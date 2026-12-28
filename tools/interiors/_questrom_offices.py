"""Offices and waiting corners of questrom.py, used on every floor. ESTIMATE: only where they lie is known (refs/survey/questrom-inside.md)."""
from ._questrom_second import NET, Frame

WALLS = {"back": ((0, 1), "back", "left", "right"), "front": ((0, -1), "front", "right", "left"), "left": ((-1, 0), "left", "front", "back"), "right": ((1, 0), "right", "back", "front")}
CLOTH = ("#8c5a4a", "#6b7f8c", "#5d6f58", "#b08a3c")


def seen_from_door(r, window):
    """(Frame from the middle of the wall opposite the window, half its width, its depth, name of the wall on the left and on the right)."""
    f, _, left, right = WALLS[window]
    u0, v0, u1, v1 = r.rect
    o = {"back": ((u0 + u1) / 2, v0), "front": ((u0 + u1) / 2, v1), "left": (u1, (v0 + v1) / 2), "right": (u0, (v0 + v1) / 2)}[window]
    W, D = (u1 - u0, v1 - v0) if f[0] == 0 else (v1 - v0, u1 - u0)
    return Frame(o, f), W / 2, D, left, right


def office(H, r, window, k=0, a=None, bare=()):
    """One desk before the window, two chairs before it, shelves and a picture. k: which of the looks;
    a: how far the desk stands to the right of the middle; bare: walls that have a window or a door where the shelves would be."""
    I = H.I
    P, W, D, left, right = seen_from_door(r, window)
    d = D - 1.75
    a = a if a is not None else (-0.25, 0.25, 0.0)[k % 3] if W > 1.4 else 0.0
    face, away = P.rot(0, -1), P.rot(0, 1)
    I.put(r, "desk_office", *P(a, d), face, tint=("#8a4430", "#74301f", "#9a5a3c")[k % 3]), I.put(r, "qu_chair_net", *P(a, d + 0.78), face, tint=NET)
    I.put(r, "qu_pc", *P(a + 0.15, d + 0.02), away, y=0.74, loose=True), I.put(r, "papers", *P(a - 0.45, d), away + 15, y=0.74, loose=True)
    if d > 2.4:
        for s in ((-0.42, 0.42), (0.35,), (-0.42, 0.42), (-0.35,))[k % 4]:
            I.put(r, "qu_chair_four", *P(a + s, d - 0.95), away, tint=CLOTH[k % 4], tint2="#8a8c8e")
    mid = lambda t: P(0, t)[0 if WALLS[window][0][0] else 1]
    one, two = (left, right) if k % 2 else (right, left)
    if one not in bare:
        I.wall_put(r, "bookcase_low", one, mid(d - 0.1), tint="#74301f")
    if two not in bare:
        I.wall_put(r, ("picture_abstract", "picture_landscape", "qu_board")[k % 3] if d > 2.6 else "picture_abstract", two, mid(max(1.35, d - 0.6)), y=0.0 if k % 3 == 2 and d > 2.6 else 0.12)
    for t in (0.3, 0.72) if D > 3.2 else (0.5,):
        I.ceil_put(r, "qu_panel_lamp", *P(0, D * t), 90 if WALLS[window][0][0] else 0)


def desks(H, r, rng, places, rot, pc=True):
    """Work places in the open: table, chair, screen. rot: where the sitting person looks."""
    import math
    s, c = math.sin(math.radians(rot)), -math.cos(math.radians(rot))
    for u, v in places:
        H.I.put(r, "qu_folding", u, v, rot), H.I.put(r, "qu_chair_net", u - s * 0.66, v - c * 0.66, rot + rng.uniform(-9, 9), tint=NET)
        if pc:
            H.I.put(r, "qu_pc", u, v, rot + 180, y=0.74, loose=True)


def corner(H, r, u, v, rot, tint, table=True):
    """Two armchairs side by side at (u, v) that look along rot, a low table before them."""
    import math
    s, c = math.sin(math.radians(rot)), -math.cos(math.radians(rot))
    for t in (-0.55, 0.55):
        H.I.put(r, "qu_armchair", u - c * t, v + s * t, rot, tint=tint)
    if table:
        H.I.put(r, "table_coffee", u + s * 1.15, v + c * 1.15, rot, tint="#7a3222")
