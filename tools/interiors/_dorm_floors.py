"""The floors above the lobby of the large halls of residence, as the university publishes them: every corridor, stair and lift, the
washrooms, lounges, laundries and kitchens that a floor shares, and the door of every student's room at its place, shut, with nothing
behind it (the owner, 28 December 2026: "none of the dorms they shoud be able to walk into").

A floor is a sheet: a dict in the metres of the hall's own plan (u along the front, v into the building), its rooms drawn to the middle
of the walls between them. _dorm_sheets.py has the sheets, refs/survey/dorm-rooms.md where they come from, docs/plan-dorm-rooms.md the
rules. raise_floors() draws them; tools/test_dorm_floors.py counts the doors against the published plans.

    rooms   {key: (what, rect or ring)}         what: a name of FURNISH; the rest of the key only tells rooms apart
    ways    [(key, key, (u, v), kind)]          fire: a pair of doors, pane: one with glass, door; wide and slim: openings without one
    stairs  {key: (rect of the flights, up)}    the same key on every floor it passes
    lifts   [(rect, key)]                       the first of a key's group runs, those after it are only its neighbours' doors
    doors   {beds or name: [(u, v), ...]}       1-4 beds, "flat", "studio", "own" (staff, cupboards): the nearest wall of a corridor
"""
import math

from . import _dorm_floor_rooms as _rooms

HALF = 0.06                                                 # half a wall
LOOK = dict(
    hall=dict(floor_mat="carpet_grey", wall_mat="#EDE7DA/plaster", ceil_mat="ceiling_white", skirting="trim_grey"),
    lobby=dict(floor_mat="vinyl_grey", wall_mat="#EDE7DA/plaster", ceil_mat="ceiling_white", skirting="trim_grey"),
    stair=dict(floor_mat="vinyl_grey", wall_mat="paint_white", ceil_mat="ceiling_white", skirting="trim_grey"),
    wet=dict(floor_mat="tile_grey", wall_mat="#E4E9E6/plaster", ceil_mat="ceiling_white", skirting="trim_grey"),
    lounge=dict(floor_mat="carpet_grey", wall_mat="#E9E2D2/plaster", ceil_mat="ceiling_white", skirting="trim_grey"),
    leaf="door_oak", frame="trim_grey", accent="#C8663A", accent2="#5D8A86", wood="#C9A06C", rail="steel", steps="concrete_polished")
FINISH = {"corridor": "hall", "lift hall": "lobby", "stair hall": "stair", "washroom": "wet", "laundry": "wet", "shared kitchen": "wet", "basins": "wet", "powder room": "wet"}


def ring_of(shape):
    """A rect or a ring, counterclockwise."""
    if len(shape) == 4 and not isinstance(shape[0], (tuple, list)):
        u0, v0, u1, v1 = shape
        return [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]
    ring = [tuple(p) for p in shape]
    return ring if sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(ring, ring[1:] + ring[:1])) > 0 else ring[::-1]


def inset(ring, d=HALF):
    out, n = [], len(ring)
    for i in range(n):
        (a, b), (c, e), (f, g) = ring[i - 1], ring[i], ring[(i + 1) % n]
        L, M = math.hypot(c - a, e - b), math.hypot(f - c, g - e)
        p, q = (-(e - b) / L, (c - a) / L), (-(g - e) / M, (f - c) / M)      # the two edges' normals, into the room
        k = 1 + p[0] * q[0] + p[1] * q[1]
        out.append((round(c + d * (p[0] + q[0]) / k, 3), round(e + d * (p[1] + q[1]) / k, 3)))
    return out


def holds(ring, p):
    inside = False
    for (a, b), (c, d) in zip(ring, ring[1:] + ring[:1]):
        if (b > p[1]) != (d > p[1]) and p[0] < a + (p[1] - b) / (d - b) * (c - a):
            inside = not inside
    return inside


def fitted(sheet, W=None, D=None, onto=None, turn=False, at=(0.0, 0.0)):
    """The sheet of one hall on another: stretched from W x D onto that one's size, turned by half a turn, moved."""
    k, m = (onto[0] / W, onto[1] / D) if onto else (1.0, 1.0)
    f = lambda p: (round((onto[0] - p[0] * k if turn else p[0] * k) + at[0], 3), round((onto[1] - p[1] * m if turn else p[1] * m) + at[1], 3))
    flip = {"back": "front", "front": "back", "left": "right", "right": "left"} if turn else {}

    def shape(s):
        if len(s) == 4 and not isinstance(s[0], (tuple, list)):
            (a, b), (c, d) = f(s[:2]), f(s[2:])
            return (min(a, c), min(b, d), max(a, c), max(b, d))
        return [f(p) for p in s]
    return dict(rooms={n: (w, shape(s)) for n, (w, s) in sheet["rooms"].items()},
                ways=[(a, b, f(p), kind) for a, b, p, kind in sheet["ways"]],
                stairs={n: (shape(r), flip.get(up, up)) for n, (r, up) in sheet["stairs"].items()},
                lifts=[(shape(r), n) for r, n in sheet["lifts"]],
                doors={w: [f(p) for p in ps] for w, ps in sheet["doors"].items()})


def joined(*sheets):
    """Sheets of one storey that stand side by side (two towers): their keys must differ."""
    out = dict(rooms={}, ways=[], stairs={}, lifts=[], doors={})
    for s in sheets:
        out["rooms"].update(s["rooms"]), out["stairs"].update(s["stairs"])
        out["ways"] += s["ways"]
        out["lifts"] += s["lifts"]
        for w, ps in s["doors"].items():
            out["doors"][w] = out["doors"].get(w, []) + ps
    return out


def side_of(rect, ring):
    """Which side of a lift opens into that room."""
    u0, v0, u1, v1 = rect
    for name, p in (("back", ((u0 + u1) / 2, v1 + 0.3)), ("front", ((u0 + u1) / 2, v0 - 0.3)), ("right", (u1 + 0.3, (v0 + v1) / 2)), ("left", (u0 - 0.3, (v0 + v1) / 2))):
        if holds(ring, p):
            return name
    raise ValueError(f"the lift {rect} does not stand at its room")


FACING = {"back": "front", "front": "back", "left": "right", "right": "left"}      # the wall of the room a lift's side stands at


def beside(car, wall, p, gap=0.12):
    """The car's place behind a wall of a lobby, its door in the middle of p."""
    w, d = car[2] - car[0], car[3] - car[1]
    u = p[0] - w / 2 if wall in ("front", "back") else p[0] + gap if wall == "right" else p[0] - gap - w
    v = p[1] - d / 2 if wall in ("left", "right") else p[1] + gap if wall == "back" else p[1] - gap - d
    return (u, v, u + w, v + d)


def shut_doors(I, rooms, sheet, look, k):
    """Every door that stays shut, on the nearest wall of a corridor."""
    halls = [r for r, what in rooms.values() if what in ("corridor", "lift hall")]
    for what, places in sheet["doors"].items():
        own = what == "own"
        w = 0.92 if own else 0.88
        for p in places:
            best = None
            for r in halls:
                for e in range(len(r.ring)):
                    a, b, L, d, n = r.edge(e)
                    t = (p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]
                    m = w / 2 + 0.1
                    if L < 2 * m:
                        continue
                    s = min(max(t, m), L - m)
                    far = math.dist(p, (a[0] + d[0] * s, a[1] + d[1] * s))
                    if best is None or far < best[0]:
                        best = far, r, e, a[0 if abs(d[0]) >= abs(d[1]) else 1] + (d[0] if abs(d[0]) >= abs(d[1]) else d[1]) * s
            if best is None or best[0] > 0.75:
                I.error(f"floor {k}: no corridor at the door {p} ({what}), the nearest is {best and round(best[0], 2)} m away")
                continue
            _, r, e, at = best
            I.shut_door(r, e, at, w=w, h=2.05, leaf="door_steel" if own else look["leaf"], frame=look["frame"], style="flush")


def raise_floors(I, b, floors, look=None, lifts=None, top=None):
    """floors: {k: (y, h, label, sheet)}. lifts: {the key of a hall with a running lift: (name, [(k, room below, wall, (u, v) or None), ...])},
    where the car stops in the lobby; the place is the middle of its door on that wall, when the lobby lies beside the true shaft.
    top: top(stairs, cars, look) draws a storey by hand above these and takes the stairs and the lifts on to it."""
    look = {**LOOK, **(look or {})}
    lifts = lifts or {}
    for k, (y, h, label, _) in sorted(floors.items()):
        I.floor(k, y=y, h=h, label=label)
    I.even_windows()
    for w in b.windows:                                     # what the module of the ground floor left shut up here
        if w.y0 > min(y for y, *_ in floors.values()):
            I.skipped.pop(w.i, None)
    stairs, cars, dress, names = {}, {}, [], {r.name for r in I.rooms}
    for k, (y, h, label, sheet) in sorted(floors.items()):
        rooms = {}
        for key, (what, shape) in sheet["rooms"].items():
            n = next(n for n in range(1, 99) if f"{what} {k}" + (f" ({n})" if n > 1 else "") not in names)
            names.add(name := f"{what} {k}" + (f" ({n})" if n > 1 else ""))
            finish = look[FINISH.get(what, "lounge")]
            rooms[key] = I.room(name, k, poly=inset(ring_of(shape)), lamps="always", windows=what not in ("washroom", "stair hall", "basins", "powder room"), **finish), what
        for a, c, p, kind in sheet["ways"]:
            r, s = rooms[a][0], rooms[c][0]
            at = p[0] if along_u(r, s, p) else p[1]
            lo, hi = shared(r, s, p)
            room = hi - lo - 0.24
            keep = lambda w: min(max(at, lo + w / 2 + 0.12), hi - w / 2 - 0.12)
            if kind in ("wide", "slim"):
                w = min(room, 1.8 if kind == "wide" else 0.95)
                I.opening(r, s, at=keep(w), w=w, h=min(2.2, h - 0.1), frame=look["frame"])
            elif kind in ("fire", "pane"):
                pair = kind == "fire" and room > 1.2
                w = min(room, 1.5 if pair else 0.95)
                I.door(r, s, at=keep(w), w=w, h=2.1, leaves=1 + pair, leaf=look["leaf"], frame=look["frame"], style="glass", glazed=0.6)
            else:
                I.door(r, s, at=keep(0.9), w=0.9, h=2.05, leaf=look["leaf"], frame=look["frame"], style="flush")
        for key, (rect, up) in sheet["stairs"].items():
            s = rooms[key][0]
            if key in stairs and stairs[key][0] == k - 1:
                I.stair(stairs[key][1], s, rect, up=up, kind="dogleg", mat=look["steps"], rail=look["rail"])
            stairs[key] = k, s
        for rect, key in sheet["lifts"]:
            r, side = rooms[key][0], side_of(rect, ring_of(sheet["rooms"][key][1]))
            group = cars.setdefault(key, (rect, []))
            if group[0] == rect:
                group[1].append((k, r, FACING[side]))
            else:
                I.wall_put(r, "lift_front", FACING[side], (rect[0] + rect[2]) / 2 if side in ("front", "back") else (rect[1] + rect[3]) / 2)
        shut_doors(I, rooms, sheet, look, k)
        dress += [(r, what, key, sheet) for key, (r, what) in rooms.items()]
    if top:
        top(stairs, cars, look)
    for i, (key, (rect, stops)) in enumerate(sorted(cars.items())):
        name, below = lifts.get(key, ("ABCD"[i], []))
        u0, v0, u1, v1 = rect
        car = (u0 + HALF, v0 + HALF, u1 - HALF, v1 - HALF)
        I.lift(car, [(k, r, wall) for k, r, wall, _ in below] + stops, name, places={k: beside(car, wall, q) for k, _, wall, q in below if q})
    seeds = {}
    for r, what, key, sheet in dress:                       # the same sheet is furnished the same on every floor, and stored once
        _rooms.furnish(I, r, what, b.rng(f"{key} {seeds.setdefault(id(sheet), len(seeds))}"), look)


def shared(r, s, p):
    """From where to where the wall runs that two rooms have in common at that place."""
    u, best = along_u(r, s, p), None
    for e in range(len(r.ring)):
        for g in range(len(s.ring)):
            (a, b, _, d, _), (c, f, _, n, _) = r.edge(e), s.edge(g)
            i = 0 if u else 1
            if abs(d[i]) < 0.98 or abs(n[i]) < 0.98 or abs(a[1 - i] - c[1 - i]) > 0.3 or abs(a[1 - i] - p[1 - i]) > 0.5:
                continue
            lo, hi = max(min(a[i], b[i]), min(c[i], f[i])), min(max(a[i], b[i]), max(c[i], f[i]))
            if lo - 0.1 < p[i] < hi + 0.1:
                best = (lo, hi) if best is None or hi - lo > best[1] - best[0] else best
    return best or (p[0 if u else 1] - 5, p[0 if u else 1] + 5)


def along_u(r, s, p):
    """Does the wall between two rooms run along u at that place?"""
    best = None
    for q in (r, s):
        for e in range(len(q.ring)):
            a, b, L, d, n = q.edge(e)
            t = min(max((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1], 0), L)
            far = math.dist(p, (a[0] + d[0] * t, a[1] + d[1] * t))
            if L > 0.8 and (best is None or far < best[0] - 0.02):
                best = far, abs(d[0]) > abs(d[1])
    return best[1]
