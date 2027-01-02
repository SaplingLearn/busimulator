"""What stands on the second floor of cas.py and over it: classrooms, seminar rooms, offices, laboratories, washrooms, corridors, window bays, the
sixth floor; not the lecture halls (_cas_halls.py). Rooms, seats, teaching walls: _cas_plan.py; what is READ about them:
refs/survey/cas-inside.md. Its own parts and the helpers: _cas_upper_kit.py.

READ or SEEN there, and built so: the number and kind of seats of every classroom, which wall has the boards, their length and colour, the blue walls of
204, 208 and 218, the carpet of stripes in the rooms renewed in 2017, the ring of tables in 310, the tables for four in 320, the curtains of 315, the
benches with rails of 415, the tall shelves with globes of 520, the screens of the observing room, the lockers. ESTIMATE: all offices, 303A, 306, 500, 502,
521, the washrooms, the window bays, the sixth floor (no picture of any), who has which desk, every word on a board or a notice."""
import math

from ._cas_upper_kit import BLACK, GREEN, MATERIALS, NAVY, SHELL, SLATE, WHITE, Front, Office, Walls, parts, write  # noqa: F401  (MATERIALS and parts are read by cas.py)

STRIPED = dict(floor="cas_upper_stripe")
LOOK = {
    "classroom 201": {}, "classroom 203": dict(wall="cas_upper_buff_wall"), "classroom 204A": dict(walls={"right": "cas_upper_blue"}), "classroom 204B": dict(walls={"right": "cas_upper_blue"}),
    "classroom 208": dict(walls={"left": "cas_upper_blue"}), "classroom 218": dict(walls={"left": "cas_upper_blue"}), "classroom 213": dict(wall="cas_upper_buff_wall"), "classroom 220": dict(wall="arts_white"),
    "classroom 212": STRIPED, "classroom 214": STRIPED, "classroom 306": dict(floor="cas_upper_moss"), "classroom 303A": dict(wall="cas_upper_buff_wall"),
    **{f"{n}": STRIPED for n in ("seminar room 310", "classroom 312", "classroom 314", "classroom 316", "classroom 318", "classroom 320")},
    "office 400": dict(floor="cas_upper_sea"), "office 400B": dict(floor="cas_upper_sea", walls={"left": "cas_upper_green_wall"}), "office 402": dict(walls={"left": "cas_upper_rust_wall"}), "office 402B": dict(wall="cas_cream"),
    "office 403": dict(floor="cas_vinyl", wall="cas_cream"), "office 404A": dict(wall="cas_cream"), "office 404B": dict(floor="cas_upper_moss"), "office 405": dict(floor="cas_vinyl", walls={"right": "cas_upper_blue"}),
    "office 406": dict(floor="cas_vinyl", wall="cas_cream"), "office 411": dict(walls={"back": "cas_upper_green_wall"}), "office 412": dict(floor="cas_upper_sea"), "office 416A": dict(floor="cas_upper_rust", wall="cas_cream"),
    "office 417": dict(floor="cas_upper_moss", wall="cas_cream"), "office 417B": dict(wall="cas_upper_buff_wall"), "office 418": dict(floor="cas_vinyl", wall="cas_cream"), "office 418A": dict(floor="cas_upper_sand"),
    "observing room": dict(floor="cas_upper_stripe", walls={"right": "cas_upper_night"}), "office 422": dict(floor="cas_vinyl"), "office 422B": dict(floor="cas_upper_sand", wall="cas_cream"), "lab 415": dict(wall="cas_cream"),
    "seminar lounge 500": dict(floor="cas_upper_rust", wall="cas_cream", walls={"right": "cas_upper_night"}), "office 501": dict(wall="cas_cream"), "seminar room 502": dict(floor="cas_carpet"),
    "office 506": dict(walls={"left": "cas_upper_night"}), "office 506A": dict(floor="cas_upper_moss"), "office 506D": dict(wall="cas_cream"), "office 508": dict(floor="cas_vinyl", wall="cas_cream"),
    "office 513": dict(floor="cas_upper_sea"), "office 514": dict(walls={"right": "cas_upper_rust_wall"}), "office 514B": dict(wall="cas_cream"), "office 514C": dict(floor="cas_upper_sand"),
    "office 515": dict(floor="cas_vinyl", wall="cas_cream"), "office 517": dict(wall="cas_upper_green_wall"), "office 518": dict(wall="cas_cream", floor="cas_upper_rust"), "office 519": dict(floor="cas_upper_moss"),
    "workshop 520": dict(floor="cas_floor", wall="cas_cream"), "lab 521": dict(wall="arts_white"), "office 524": dict(walls={"left": "cas_upper_blue"}),
    "office 603": dict(floor="cas_vinyl"), "office 604": dict(floor="cas_upper_sea", wall="cas_cream"), "office 605": dict(floor="cas_vinyl", wall="cas_cream"),
}
OWN_LIGHT = set()

OAK, PALE, DARK, RED = "#a5713f", "#c9a36c", "#6a4630", "#8c3b36"
CLOTH = ("#3c4450", "#5a3a3c", "#3d5548", "#2b2c2f", "#6b5a44")


# ---- windows, floors, ceilings -----------------------------------------------------------------------------------------

def windows(H, W, r, cooler=None, drop=0.55, curtains=None, heat=True, steps=(1.0, 1.5, 0.7)):
    """Under every window a radiator, over it a grey blind, each let down as somebody left it; in one of them an air conditioner."""
    I = H.I
    for wall in ("front", "back", "left", "right"):
        try:
            P = H.panes(r, wall)
        except Exception:                                      # a wall in several pieces
            continue
        for k, (at, w, sill, head) in enumerate(P):
            if heat and sill > 0.72:
                W.put(r, "auto_rad", wall, at, tint="#d8d2c2")
            if curtains:
                I.wall_put(r, "curtain_pair", wall, at, y=min(0.95, r.h - 2.5), loose=True, tint=curtains)
            else:
                d = min(head - sill - 0.2, drop * steps[k % len(steps)])
                with I.on_wall(r, wall, at) as m:
                    m.box("plastic_grey", -w / 2 - 0.02, head - 0.05, 0.004, w / 2 + 0.02, head + 0.03, 0.055, "-z")
                    m.sheet("cas_upper_blind", (-w / 2, head - d, 0.025), (w / 2, head - d, 0.025), (w / 2, head - 0.05, 0.025), (-w / 2, head - 0.05, 0.025))
                    m.box("plastic_grey", -w / 2, head - d - 0.03, 0.016, w / 2, head - d, 0.034)
            if k == cooler:
                I.wall_put(r, "cas_upper_cooler", wall, at, y=sill + 0.01, loose=True)


def band(H, r, mat="cas_upper_buff", y0=0.80, y1=0.93):
    """The board of wood that runs round a classroom where the backs of the chairs would touch the wall."""
    for e in range(len(r.ring)):
        for a, b in H.free(r, e, y0, y1, gap=0.10, least=0.2):
            n = max(1, round((b - a) / 2.4))
            for k in range(n):
                with H.I.on_wall(r, e, a + (b - a) * (k + 0.5) / n) as m:
                    w = (b - a) / n / 2
                    m.box(mat, -w, y0, 0, w, y1, 0.018, "-z" + ("-x" if k else "") + ("+x" if k < n - 1 else ""))


def line(H, r, d=0.42, w=0.05, mat="cas_upper_line"):
    """The black line in the tiles along the walls."""
    u0, v0, u1, v1 = r.rect
    v1 = min(p[1] for p in r.ring if p[1] > (v0 + v1) / 2)
    m = H.I.mesh(r)
    Q = lambda a, b, c, e: m.quad(mat, (a, r.y + 0.004, b), (c, r.y + 0.004, b), (c, r.y + 0.004, e), (a, r.y + 0.004, e))
    u0, v0, u1, v1 = u0 + d, v0 + d, u1 - d, v1 - d
    nu, nv = 4, 4
    for k in range(nu):
        a, b = u0 + (u1 - u0) * k / nu, u0 + (u1 - u0) * (k + 1) / nu
        Q(a, v0, b, v0 + w), Q(a, v1 - w, b, v1)
    for k in range(nv):
        a, b = v0 + w + (v1 - v0 - 2 * w) * k / nv, v0 + w + (v1 - v0 - 2 * w) * (k + 1) / nv
        Q(u0, a, u0 + w, b), Q(u1 - w, a, u1, b)


def stripes(H, r, turned=False):
    """The woven stripes over the plain carpet, which shows as a narrow edge along the walls."""
    u0, v0, u1, v1 = r.rect
    a, b = (1.6, 2.0) if turned else (2.0, 1.6)
    nu, nv = int((u1 - u0 - 0.1) / a), int((v1 - v0 - 0.1) / b)
    for i in range(nu):
        for j in range(nv):
            H.I.put(r, "cas_upper_stripes", (u0 + u1) / 2 + a * (i - (nu - 1) / 2), (v0 + v1) / 2 + b * (j - (nv - 1) / 2), 90 if turned else 0, loose=True)


def overhead(H, r, part, u, v, rot=0.0, clear=0.75):
    """Hangs it where no lamp is, as near to (u, v) as can be."""
    lamps = [(p["u"], p["v"]) for p in H.I.placed if p["room"] is r and p["how"] == "ceiling"]
    spots = sorted(((math.hypot(a, b), u + a, v + b) for a in (0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05) for b in (0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05)))
    for _, a, b in spots:
        if r.holds((a, b)) and all(abs(a - p) + abs(b - q) > clear for p, q in lamps):
            return H.I.ceil_put(r, part, a, b, rot)


# ---- classrooms --------------------------------------------------------------------------------------------------------

def boards(H, W, F, list_, tint, writing=()):
    """list_: [(small?, wall or None for the teaching wall, place from the left of whoever looks at it, in metres from its middle)]."""
    for k, (small, wall, off) in enumerate(list_):
        wall = wall or F.wall
        mid = F.mid if wall in (F.wall, F.back) else F.along(F.deep / 2)
        at = W.hang(F.r, "cas_upper_board_small" if small else "cas_upper_board", wall, mid + off, tint=tint)
        if at is None:
            H.I.warnings.append(f"{F.r.name}: no room for board {k}")
        elif k < len(writing) and writing[k]:
            write(H, F.r, wall, at, writing[k], tint == WHITE)


def rows(H, F, part, n, d0, pitch, blocks, start, aisle=0.8, step=0.63, tint=NAVY, arc=0.0, wob=2.5, tag="", tints=None):
    """Seats in rows before the board: blocks of so many with an aisle between, the first seat of each row at `start` along the board."""
    I, r, rng = H.I, F.r, H.b.rng(F.r.name + tag)
    xs, x = [], start
    for b in blocks:
        for _ in range(b):
            xs.append(x)
            x += step
        x += aisle
    mid, j = (xs[0] + xs[-1]) / 2, 0
    while n > 0:
        for x in xs:
            if n > 0:
                t = (x - mid) / ((xs[-1] - xs[0]) / 2)
                out = rng.random() < 0.16
                I.put(r, part, *F.P(d0 + pitch * j - arc * t * t, x + (rng.uniform(-0.02, 0.02) if out else 0)), F.seat + F.turn * 22 * t * (arc > 0) + (rng.uniform(-3 * wob, 3 * wob) if out else 0), tint=tints[j % len(tints)] if tints else tint)
                n -= 1
        j += 1


def lectern(H, F, x, d=1.25, desk=True, wood="#8a5a38", side=1.35):
    """What the teacher has: a lectern of wood, or a desk with the room's computer."""
    I = H.I
    if desk:
        I.put(F.r, "auto_desk_teacher", *F.P(d, x), F.seat, tint=wood)
        I.put(F.r, "cds_task", *F.P(d - 0.68, x + 0.25), F.out + 12, tint=BLACK)
    else:
        I.put(F.r, "lectern", *F.P(d, x), F.out, tint=wood)
        I.put(F.r, "table_class_single", *F.P(d + 0.05, x + side * 0.72), F.seat)


def things(H, W, F, screen=None, projector=True, clock=True, bin_=True, notices="noticeboard", pictures=()):
    """Screen, projector, clock, notice board, bin, the switches beside the door."""
    I, r = H.I, F.r
    if screen is not None:
        I.wall_put(r, "screen_projection", F.wall, F.mid + screen, y=min(0.6, r.h - 2.85), off=0.105, loose=True)
    if projector:
        overhead(H, r, "projector", *F.P(3.1, F.mid + (screen or 0)), F.out)
    if clock:
        W.hang(r, "auto_clock", F.back, F.mid + 1.0)
    door = next(((w, o) for w in ("front", "back") for e in [I._on_wall(r, w, None)[0]] for *_, o in r.openings[e] if o.kind == "door"), None)
    if door:
        w, o = door
        m = (o.pa[0][0] + o.pa[1][0]) / 2
        W.hang(r, "switch_double", w, m + (0.85 if m < (r.rect[0] + r.rect[2]) / 2 else -0.85), margin=0.03)
        if notices:
            W.hang(r, notices, w, m)
        if bin_:
            e = 1 if m < (r.rect[0] + r.rect[2]) / 2 else -1
            I.put(r, "bin_waste", m + e * 0.95, (r.rect[1] + 0.24) if w == "front" else r.rect[3] - 0.24, loose=True)
    for part, wall, near in pictures:
        W.hang(r, part, wall, near)


def classrooms(H, W):
    """Second and third floor."""
    I, TAB, ROLL = H.I, "cas_upper_chair_tablet", "cas_upper_chair_wheels"

    def old(name, cooler=0, drop=0.5, **k):
        F = Front(H, name)
        windows(H, W, F.r, cooler, drop, **k), line(H, F.r)
        return F
    # ---- second floor: the old rooms, tablet chairs in rows
    F = old("classroom 201", 1)                                # history: 31 feet of board, maps
    boards(H, W, F, [(0, None, -2.1), (0, None, 1.75), (1, "back", -1.6)], GREEN, ([("line", -0.1, 1.55, 0.85), ("1492", -1.0, 1.93), ("1648", 0.0, 1.93), ("1789", 0.9, 1.93), ("text", -0.3, 1.18, 0.3)],
                                                                            [("WHO WRITES HISTORY", 0, 1.9, 0.09), ("text", -0.7, 1.45, 0.42), ("text", 0.85, 1.4, 0.36)], ()))
    rows(H, F, TAB, 40, 2.75, 0.98, (4, 4), 1.95), lectern(H, F, 7.5, 1.3, desk=False, side=-1.0)
    things(H, W, F, screen=None, pictures=(("map_wall", "right", 3.0), ("map_wall", "right", 6.0)))
    F = old("classroom 203", 2, 0.8)                           # mathematics
    boards(H, W, F, [(1, None, -2.75), (1, None, -0.15), (1, None, 2.45), (1, "back", -2.5)], SLATE, ([("curve", -0.55, 1.5, 0.45), ("text", 0.6, 1.5, 0.3)], [("triangle", -0.5, 1.55, 0.42), ("vectors", 0.6, 1.5, 0.4)], [("text", 0, 1.5, 0.5)], [("waves", 0, 1.5, 0.5)]))
    rows(H, F, TAB, 50, 2.7, 0.96, (3, 5), 1.9, aisle=0.85), lectern(H, F, 7.9, 1.35), things(H, W, F)
    F = old("classroom 213", 0, 0.6)                           # languages
    boards(H, W, F, [(0, None, -1.3), (1, None, 2.0)], GREEN, ([("TO GO - TO HAVE GONE", -0.5, 1.9, 0.08), ("text", -0.9, 1.4, 0.42), ("text", 0.8, 1.45, 0.4)], [("blobs", 0, 1.5, 0.42)]))
    rows(H, F, TAB, 51, 2.7, 0.98, (5, 4), 1.75), lectern(H, F, 7.9, 1.3), things(H, W, F, screen=-2.3, pictures=(("picture_set", "right", 3.0), ("poster", "right", 6.0), ("poster", "right", 5.0)))
    F = old("classroom 204A", 0)                               # writing
    boards(H, W, F, [(0, None, -2.0), (0, None, 1.85)], GREEN, ([("ONE IDEA EACH PARAGRAPH", 0, 1.92, 0.08), ("text", -0.8, 1.4, 0.4), ("text", 0.7, 1.45, 0.35)], [("blobs", -0.5, 1.5, 0.42), ("DRAFT DUE FRIDAY", 1.0, 1.25, 0.06)]))
    rows(H, F, TAB, 38, 2.35, 0.95, (5, 5), 14.45, aisle=0.75), lectern(H, F, 14.3, 1.1, desk=False), things(H, W, F, pictures=(("poster", "left", 19.5), ("poster", "left", 18.6)))
    F = old("classroom 204B", 1, 0.9)                          # philosophy: one board and a wall of notices
    boards(H, W, F, [(0, None, 0.6)], GREEN, ([("IF P THEN Q", -0.9, 1.88, 0.1), ("tree", 0.1, 1.5, 0.46), ("text", 1.15, 1.45, 0.34)],))
    rows(H, F, TAB, 34, 2.3, 0.97, (4, 5), 14.75, aisle=0.95), lectern(H, F, 20.0, 1.15), things(H, W, F, screen=-2.6, pictures=(("noticeboard_large", "left", 17.5),))
    F = old("classroom 208", 0, 0.5)                           # economics, black boards
    boards(H, W, F, [(1, None, -1.35), (1, None, 1.2)], SLATE, ([("curve", -0.5, 1.5, 0.45), ("bars", 0.6, 1.5, 0.36)], [("text", 0, 1.5, 0.48)]))
    rows(H, F, TAB, 35, 2.35, 0.95, (5, 4), 14.6, aisle=0.85), lectern(H, F, 14.5, 1.1, desk=False), things(H, W, F, screen=2.7, pictures=(("picture_landscape", "left", 16.0),))
    F = old("classroom 216", 1, 0.7)                           # the large one in the east wing
    boards(H, W, F, [(0, None, -1.3), (1, None, 2.1)], SLATE, ([("WHAT DID WE SEE", -0.9, 1.9, 0.09), ("bars", -1.1, 1.4, 0.42), ("text", 0.2, 1.45, 0.4), ("curve", 1.3, 1.5, 0.36)], [("text", 0, 1.5, 0.5)]))
    rows(H, F, TAB, 63, 2.75, 0.95, (3, 4, 3), 14.35, aisle=0.72), lectern(H, F, 14.6, 1.35), things(H, W, F, screen=2.6, notices="noticeboard_large")
    F = old("classroom 218", 0, 1.1)                           # art and poems
    boards(H, W, F, [(1, None, -1.3), (1, None, 1.25)], GREEN, ([("text", -0.3, 1.5, 0.45)], [("READ IT ALOUD", 0, 1.9, 0.09), ("text", 0, 1.4, 0.4)]))
    rows(H, F, TAB, 35, 2.1, 0.88, (4, 5), 14.55, aisle=0.8), lectern(H, F, 14.4, 1.0, desk=False), things(H, W, F, pictures=(("picture_abstract", "left", 16.0), ("picture_abstract", "left", 18.0)))
    F = old("classroom 220", 1, 0.6)                           # geography
    boards(H, W, F, [(0, None, -0.9), (1, None, 2.3)], GREEN, ([("rings", -0.9, 1.5, 0.4), ("text", 0.6, 1.5, 0.45)], ()))
    rows(H, F, TAB, 32, 2.6, 1.0, (4, 4), 14.75, aisle=1.15), lectern(H, F, 20.2, 1.25), things(H, W, F, screen=-2.2, pictures=(("map_wall", "right", 16.5),)), I.put(F.r, "globe", 80.15, 13.55)
    for n in ("201", "203", "204A", "204B", "208", "213", "216", "218", "220"):
        band(H, H.r[f"classroom {n}"], "walnut" if n in ("201", "216", "203") else "cas_upper_buff")
    # ---- chairs on wheels: no two rooms were left alike
    F = Front(H, "classroom 212")                              # two bows
    stripes(H, F.r), windows(H, W, F.r, 1, 0.5)
    boards(H, W, F, [(0, None, -1.95), (0, None, 1.9), (0, "left", 1.0), (1, "front", 2.2)], GREEN, ([("blobs", -0.7, 1.5, 0.42), ("text", 0.8, 1.45, 0.4)], [("DEBATE: FOR - AGAINST", 0, 1.9, 0.09), ("text", -0.8, 1.4, 0.35), ("text", 0.9, 1.4, 0.35)], [("line", 0, 1.5, 0.8)]))
    rows(H, F, ROLL, 22, 2.75, 1.08, (4, 4), 15.0, aisle=0.15, step=0.74, tint=BLACK, arc=0.5, wob=6), lectern(H, F, 20.3, 1.2), things(H, W, F)
    F = Front(H, "classroom 214")
    stripes(H, F.r), windows(H, W, F.r, 0, 0.9)
    boards(H, W, F, [(0, None, -1.95), (0, None, 1.9), (0, "right", -1.6), (0, "right", 2.2), (0, "front", -1.0)], GREEN, ([("text", -0.8, 1.5, 0.45), ("tree", 0.8, 1.5, 0.45)], [("curve", -0.9, 1.5, 0.45), ("curve", 0.6, 1.5, 0.45)], [("GROUP 1", -1.0, 1.92, 0.07), ("text", -1.0, 1.45, 0.34), ("GROUP 2", 0.8, 1.92, 0.07), ("text", 0.8, 1.45, 0.34)], [("GROUP 3", -1.0, 1.92, 0.07), ("bars", -1.0, 1.4, 0.36)]))
    rows(H, F, ROLL, 35, 2.3, 0.94, (5, 4), 14.45, aisle=0.6, step=0.69, tint=BLACK, wob=7), lectern(H, F, 20.6, 1.1), things(H, W, F, screen=None)
    # ---- third floor
    F = old("classroom 303A", None, 0.6)
    boards(H, W, F, [(0, None, -0.4)], GREEN, ([("text", -0.9, 1.5, 0.42), ("triangle", 0.8, 1.5, 0.45)],))
    rows(H, F, TAB, 20, 1.95, 0.92, (4, 3), 2.0, aisle=0.7, tint="#5b3a3a"), lectern(H, F, 7.3, 1.0, desk=False, side=-1.0), things(H, W, F), band(H, F.r)
    W.hang(F.r, "bookcase_low", "right", 2.4)
    F = Front(H, "classroom 306")
    windows(H, W, F.r, 0, 0.7), band(H, F.r)
    boards(H, W, F, [(0, None, -1.2), (1, None, 2.1)], GREEN, ([("orbit", -0.9, 1.5, 0.5), ("text", 0.7, 1.5, 0.45)], [("QUIZ ON MONDAY", 0, 1.9, 0.08), ("text", 0, 1.4, 0.4)]))
    rows(H, F, TAB, 45, 2.3, 0.95, (4, 5), 14.55, aisle=0.8, tint="#3d4f47"), lectern(H, F, 14.45, 1.1, desk=False), things(H, W, F, screen=-2.4, pictures=(("poster", "right", 17.5), ("poster", "right", 18.5), ("poster", "right", 19.5)))
    F = old("classroom 315", None, curtains="#8b8d90")         # grey curtains, a board of wood along the sills
    boards(H, W, F, [(0, None, -1.25), (1, None, 2.05)], GREEN, ([("THREE CAUSES", -0.8, 1.9, 0.1), ("text", -0.9, 1.4, 0.4), ("line", 0.9, 1.45, 0.45)], [("text", 0, 1.5, 0.5)]))
    rows(H, F, TAB, 54, 2.65, 0.97, (4, 5), 1.75), lectern(H, F, 7.9, 1.3, wood="#6a4630"), things(H, W, F, screen=-2.2, pictures=(("picture_landscape", "right", 3.0), ("picture_landscape", "right", 6.0))), band(H, F.r, "walnut")
    for a, b in zip([48.21] + [q[0] + 1.06 for q in H.panes(F.r, "front")], [q[0] - 1.06 for q in H.panes(F.r, "front")] + [57.99]):
        if b - a > 0.3:
            with I.on_wall(F.r, "front", (a + b) / 2) as m:
                m.box("walnut", -(b - a) / 2, 0.94, 0, (b - a) / 2, 0.98, 0.10, "-z")
    # ---- the six rooms of 2017
    F = Front(H, "seminar room 310")                           # a ring of tables, twenty places, the door beside the screen
    r = F.r
    stripes(H, r), windows(H, W, r, None, 0.9)
    c, d = (r.rect[0] + r.rect[2]) / 2, 17.75
    for x, y, a in [(c + 1.24 * k, d + 2.63 * q, 90 + 90 * -q) for q in (-1, 1) for k in (-1, 0, 1)] + [(c + 1.51 * q, d - 1.5 + 1.5 * k, 270 if q > 0 else 90) for q in (-1, 1) for k in range(3)]:
        I.put(r, "ninth_table_flip_short" if abs(y - d) > 2.5 else "cds_desk", x, y, a)
    rng = H.b.rng("310")
    for x, y, a in [(c + (-1.35, -0.45, 0.45, 1.35)[k], d - 3.36, 180) for k in range(4)] + [(c + (-1.35, -0.45, 0.45, 1.35)[k], d + 3.36, 0) for k in range(4)] + [(c + s * 2.2, d - 2.05 + 0.82 * k, 90 if s < 0 else 270) for s in (-1, 1) for k in range(6)]:
        I.put(r, "cds_task", x, y, a + rng.uniform(-12, 12), tint=SHELL)
    boards(H, W, F, [(1, None, 0.9), (1, "left", 0.9), (1, "left", -1.9), (1, "right", -0.5)], WHITE, ([], [("blobs", 0, 1.5, 0.42)], [("text", 0, 1.5, 0.45)], [("NEXT WEEK: CHAPTER 7", 0, 1.9, 0.07), ("text", 0, 1.4, 0.4)]))
    things(H, W, F, screen=0.9, notices=None)
    F = Front(H, "classroom 312")                              # rows of a wide bow
    stripes(H, F.r), windows(H, W, F.r, None, 0.6)
    boards(H, W, F, [(0, None, -1.5), (1, None, 1.75), (1, "front", 0.6)], WHITE, ([("text", -0.9, 1.5, 0.42), ("waves", 0.8, 1.5, 0.45)], [("text", 0, 1.5, 0.45)], ()))
    rows(H, F, ROLL, 20, 2.9, 1.2, (4, 3), 14.9, aisle=0.55, step=0.8, tint=SHELL, arc=0.5, wob=7), lectern(H, F, 20.5, 1.15, wood=PALE), things(H, W, F, screen=1.6)
    F = Front(H, "classroom 314")                              # a horseshoe
    r = F.r
    stripes(H, r, True), windows(H, W, r, None, 1.2)
    boards(H, W, F, [(0, None, 0.0), (1, "right", 2.0), (1, "right", -1.2)], WHITE, ([("tree", -1.0, 1.5, 0.45), ("text", 0.5, 1.5, 0.45)], [("blobs", 0, 1.5, 0.4)], ()))
    rng = H.b.rng("314")
    for d, x in [(2.0 + 0.75 * k, s * 3.05) for s in (-1, 1) for k in range(4)] + [(5.35, -2.55 + 0.73 * k) for k in range(8)] + [(4.1, -1.14 + 0.76 * k) for k in range(4)]:
        (u, v), (a, b) = F.P(d, F.mid + x), F.P(2.0, F.mid + 0.2 * x)
        I.put(r, ROLL, u, v, math.degrees(math.atan2(a - u, v - b)) + rng.uniform(-8, 8), tint=SHELL)
    I.put(r, "lectern_media", *F.P(1.05, 20.2), F.out, tint="#e4e2dc"), things(H, W, F, screen=-0.9)
    F = Front(H, "classroom 316")                              # four groups of five, each with a board on wheels near it
    r = F.r
    stripes(H, r), windows(H, W, r, None, 0.5)
    boards(H, W, F, [(0, None, -1.3), (1, None, 2.0), (1, "left", -2.0), (1, "left", 0.9)], WHITE, ([("COMPARE YOUR RESULTS", 0, 1.9, 0.08), ("bars", -0.9, 1.4, 0.38), ("text", 0.7, 1.45, 0.38)], [("text", 0, 1.5, 0.4)], [("rings", 0, 1.5, 0.4)], [("text", 0, 1.5, 0.45)]))
    rng = H.b.rng("316")
    for g, (d, x) in enumerate(((2.65, 15.9), (2.6, 19.75), (5.05, 15.6), (5.1, 18.3))):
        cu, cv = F.P(d, x)
        for k in range(5):
            t = math.radians(72 * k + 31 * g)
            u, v = cu + 0.86 * math.cos(t), cv + 0.86 * math.sin(t)
            I.put(r, ROLL, u, v, math.degrees(t) + 270 + rng.uniform(-10, 10), tint=SHELL)
    I.put(r, "lectern_media", *F.P(1.0, 14.6), F.out, tint="#e4e2dc"), things(H, W, F, screen=2.0)
    F = Front(H, "classroom 318")                              # twos and threes, pushed about
    r = F.r
    stripes(H, r, True), windows(H, W, r, None, 0.8)
    boards(H, W, F, [(0, None, 1.4), (1, None, -1.9), (0, "right", -0.8)], WHITE, ([("SPEAK FOR TWO MINUTES", 0, 1.9, 0.08), ("text", -0.9, 1.4, 0.38), ("orbit", 0.8, 1.4, 0.42)], [], [("line", 0, 1.5, 0.8)]))
    rows(H, F, ROLL, 20, 2.4, 1.05, (2, 2, 2), 14.9, aisle=0.85, step=0.76, tint=SHELL, wob=8), lectern(H, F, 20.7, 1.1, wood=PALE), things(H, W, F, screen=-1.9)
    F = Front(H, "classroom 320")                              # seven tables for four
    r = F.r
    stripes(H, r), windows(H, W, r, None, 0.6)
    boards(H, W, F, [(0, None, -1.2), (1, None, 2.0), (0, "left", 1.2), (1, "front", 1.9)], WHITE, ([("text", -0.8, 1.5, 0.45), ("curve", 0.9, 1.5, 0.45)], [("TABLE 4: SHOW US", 0, 1.9, 0.08), ("text", 0, 1.4, 0.38)], [("blobs", -0.6, 1.5, 0.42), ("text", 0.9, 1.5, 0.4)], ()))
    rng = H.b.rng("320")
    for d, x in ((2.5, 14.85), (2.5, 16.7), (2.55, 18.55), (2.5, 20.4), (4.95, 16.6), (4.9, 18.5), (4.95, 20.4)):
        I.put(r, "cds_desk", *F.P(d, x), 90)
        for s in (-1, 1):
            for t in (-0.37, 0.37):
                I.put(r, "cds_task", *F.P(d + s * 0.67, x + t), (90 if s > 0 else 270) + rng.uniform(-9, 9), tint=SHELL)
    lectern(H, F, 14.5, 1.0, wood=PALE), things(H, W, F, screen=-1.6)


# ---- offices -----------------------------------------------------------------------------------------------------------------

def office(H, W, name, **k):
    """Office() of a room, its blinds and radiators and the switch at its door; which hand the door is on is read off the plan."""
    r = H.r[name]
    at = {w: [(o.pa[0][0] + o.pa[1][0]) / 2 for *_, o in r.openings[H.I._on_wall(r, w, None)[0]] if o.kind == "door" and not (o.b is r and w == "back" and o.a.name.startswith("office"))] for w in ("front", "back")}
    far = not at["front"] and bool(at["back"])
    o = Office(H, W, name, door="back" if far else "front")
    if at["back" if far else "front"]:
        u = at["back" if far else "front"][0]
        x = r.rect[2] - u if far else u - r.rect[0]
        o.mirror = x > o.W / 2
        o.hang("switch", "door", (o.W - x if o.mirror else x) + 0.7)
    for a, v in k.pop("as_", {}).items():
        setattr(o, a, v)
    windows(H, W, r, k.pop("cooler", None), k.pop("drop", 0.45), **k)
    return o


def shelves(o, wall, *at, part="auto_books", tint=OAK):
    for s in at:
        o.wall(part, wall, s, tint=tint)


def laid(o, x, y, a=0, what=("books_pile", "papers"), spread=0.3):
    """Books and papers on a table."""
    for k, w in enumerate(what):
        o.on(w, x + o.rng.uniform(-0.04, 0.04) + spread * (k - (len(what) - 1) / 2), y + o.rng.uniform(-0.05, 0.05), a + o.rng.uniform(-20, 20))


def across(o, wood=OAK, cloth="#3c4450", books=3, table=True, guest="chair_dining", files=True, board=None, seat="#5a3a3c", x=1.15):
    """A professor who looks at the door: the desk with its wing across the room, two chairs before it, books up the long wall."""
    D = o.D
    o.desk(x, D - 1.85, 180, "auto_desk_l", wood, cloth=cloth, back=0.78, side=-0.05)
    for k in (-1, 1):
        o.put(guest, x + 0.42 * k, D - 3.15, 180 + o.rng.uniform(-14, 14), tint=seat)
    shelves(o, "L", *[D - 4.5 - 0.98 * k for k in range(books)], tint=wood)
    if files:
        o.wall("auto_files", "R", D - 4.3, tint="#8c8f8c")
    if board:
        at = o.hang("cas_upper_board_small", "R", D - 2.2, tint=WHITE if board[0] == "w" else SLATE)
        write(o.H, o.r, o.name("R"), at, board[1:], board[0] == "w")
    if table:
        o.round(o.W - 0.68, 1.35, 2, "chair_dining", seat, wood=wood, start=90)
    o.hang("auto_coats", "door", o.W)


def along(o, wood=OAK, cloth="#2b2c2f", books=(), seat="#3d5548", board=(), armchair=True, second=True, part="auto_desk"):
    """A desk against the long wall beside the window, a second table that is full of paper, one soft chair to read in, a board for thinking."""
    D, W = o.D, o.W
    o.desk(0.46, D - 1.35, 90, part, wood, cloth=cloth)
    if second:
        o.put("auto_table_small", 0.46, D - 2.95, 90, tint=wood), laid(o, 0.46, D - 3.2, 90), laid(o, 0.46, D - 2.7, 90, ("books_open", "books_pile"))
    if armchair:
        o.put("auto_armchair", W - 0.62, D - 1.0, 250, tint=seat), o.put("lamp_floor", W - 0.36, D - 1.85), o.put("auto_table_low", W - 0.75, D - 2.68, 90, tint=wood)
    shelves(o, "R", *books, tint=wood)
    if board:
        at = o.hang("cas_upper_board", "L", D - 5.2, tint=SLATE)
        if at is not None:
            write(o.H, o.r, o.name("L"), at, board)


def places(o, where, wood=PALE, cloths=CLOTH, part="auto_desk", back=0.72):
    """Desks of people who share a room: [(x, y, the way their front looks)]."""
    for k, (x, y, a) in enumerate(where):
        o.desk(x, y, a, part, wood, cloth=cloths[k % len(cloths)], back=back)


def four(o, x, y, a=90, wood=PALE, screen_="#5d7f8c", cloths=CLOTH):
    """Four desks round a low screen and their chairs."""
    o.put("auto_desks", x, y, a, tint=wood, tint2=screen_)
    t = math.radians(a)
    for k, (s, f) in enumerate(((-0.7, 1.2), (0.7, 1.2), (-0.7, -1.2), (0.7, -1.2))):
        o.put("auto_chair", x + math.cos(t) * s + math.sin(t) * f, y + math.sin(t) * s - math.cos(t) * f, a + (180 if f > 0 else 0) + o.rng.uniform(-25, 25), tint=cloths[k % len(cloths)])


def fourth(H, W):
    """Fourth floor: the college's advisers, then the astronomers."""
    sky, spiral, worlds = "cas_upper_print_sky", "cas_upper_print_spiral", "cas_upper_print_worlds"
    o = office(H, W, "office 400")                            # the front room
    o.desk(1.6, 3.3, 180, "auto_desk_l", PALE, back=0.78), o.wall("generic_pigeonholes", "R", 3.6), o.wall("cabinet_lateral", "R", 3.4), o.wall("auto_binders", "L", 5.4), o.wall("auto_binders", "L", 6.5), o.put("auto_copier", o.W - 0.42, 5.3, 270)
    o.round(1.9, o.D - 1.55, 3, tint="#5d7f8c", start=200), o.put("auto_cooler", o.W - 0.25, 6.3, 270), o.hang(spiral, "L", 2.6), o.hang("noticeboard", "door", o.W), o.put("chair_dining", o.W - 0.4, 2.35, 270, tint=NAVY)
    o = office(H, W, "office 400B", as_=dict(mirror=False))               # who heads them
    o.desk(1.5, o.D - 2.3, 180, "auto_desk_l", DARK, "auto_chair", BLACK, back=0.78), o.put("chair_library", 1.1, o.D - 3.7, 180), o.put("chair_library", 1.95, o.D - 3.65, 172)
    shelves(o, "R", 3.0, 3.98, 4.96, 5.94, 6.92, tint=DARK), o.put("auto_sofa_2", 0.50, 2.9, 90, tint="#6b4a3a"), o.put("auto_table_low", 1.45, 2.9, 90, tint=DARK), o.hang(sky, "L", 2.9), o.put("auto_plant", 0.55, 1.1), o.hang("picture_landscape", "door", 2.2)
    o = office(H, W, "office 402", drop=0.6)                              # advisers of the college
    o.put("auto_reception", 3.3, 2.75, 0, tint=PALE, tint2="#8c3b36"), o.put("auto_chair", 3.0, 3.6, 8, tint=BLACK), o.put("auto_chair", 4.1, 3.65, -14, tint=BLACK)
    for y in (1.75, 2.4, 3.05):
        o.put("dorm_chair_arc", 0.42, y, 90, tint=RED)
    o.wall("magazine_rack", "door", 2.75), o.hang("noticeboard_large", "door", 4.6), o.put("auto_table_round", 0.62, 4.0, tint=PALE), o.on("papers", 0.6, 4.0), o.hang("poster", "L", 2.4), o.hang("poster", "L", 3.3)
    for k, x in enumerate((1.25, 3.75, 6.2)):
        o.desk(x, o.D - 1.65, 180, "auto_desk", PALE, cloth=CLOTH[k]), o.put("chair_dining", x + 0.25, o.D - 2.85, 180 + 9 * k, tint=NAVY)
        if k:
            o.put("auto_panel", (2.5, 5.0)[k - 1], o.D - 1.3, 90, tint="#8a8f96"), o.put("auto_panel", (2.5, 5.0)[k - 1], o.D - 2.95, 90, tint="#8a8f96")
    o.wall("auto_files", "R", 3.1, tint="#8c8f8c"), o.wall("auto_files", "R", 4.5, tint="#8c8f8c"), o.put("auto_plant", 6.95, 0.6), o.put("auto_copier", 5.9, 0.42, 180)
    H.text(o.r, "right", 13.05 + 3.8, 2.3, "WALK-IN HOURS 10 - 4", 0.12, 2.0, "cas_plate")
    o = office(H, W, "office 402B", as_=dict(mirror=False))               # and who leads them
    across(o, DARK, books=2, guest="chair_dining", seat=NAVY, board=("w", ("text", -0.5, 1.5, 0.42), ("bars", 0.6, 1.45, 0.36)))
    o = office(H, W, "office 403")                                        # two who teach share it with a round table
    places(o, [(0.46, o.D - 1.35, 90), (o.W - 0.46, o.D - 1.6, 270)], OAK), o.round(2.6, 3.0, 4, "chair_dining", "#6b5a44", "ninth_table_round", OAK, q=0.95, start=40), laid(o, 2.6, 3.0)
    shelves(o, "L", 2.6, 3.6, 4.6), shelves(o, "R", 4.3, 5.28), o.hang(worlds, "R", 2.4), o.hang("auto_coats", "door", 3.0), o.put("auto_plant", o.W - 0.6, 0.62)
    o = office(H, W, "office 404A")
    along(o, DARK, BLACK, (1.9, 2.9, 3.9, 4.9), "#6b4a3a", (("text", -0.9, 1.5, 0.45), ("waves", 0.7, 1.5, 0.5)))
    o = office(H, W, "office 404B", drop=0.9)
    across(o, PALE, "#3d5548", 3, True, "chair_dining", True, None, "#3d5548", 2.0), o.hang(spiral, "R", o.D - 1.3), o.hang("map_wall", "R", 3.0)
    o = office(H, W, "office 405", cooler=0)
    along(o, PALE, "#5a3a3c", (1.9, 2.9), "#8c3b36", armchair=False, board=(("orbit", -0.9, 1.5, 0.5), ("text", 0.8, 1.5, 0.45)))
    o.put("auto_table_meet", o.W - 0.68, o.D - 2.6, 90, tint=PALE), laid(o, o.W - 0.7, o.D - 2.2, 90, ("papers", "books_open")), o.put("chair_dining", o.W - 0.7, o.D - 4.25, 180, tint=NAVY)
    o = office(H, W, "office 406", cooler=1, drop=0.7)                    # eight who write their theses
    four(o, 1.72, 6.25, 90, PALE, "#8a5a50"), four(o, 4.78, 6.25, 90, PALE, "#8a5a50"), o.put("auto_sofa", 4.5, 0.55, 180, tint="#5d7f8c"), o.put("auto_table_low", 4.5, 1.6, 0, tint=OAK), o.on("cup_paper", 4.3, 1.6, h=0.47), o.on("books_pile", 4.7, 1.65, h=0.47)
    shelves(o, "R", 2.3, 3.3), o.put("auto_plant", 5.85, 0.75), o.hang("poster", "door", 3.9), o.hang("poster", "door", 5.0), o.hang("picture_abstract", "R", 5.6), o.hang("noticeboard", "L", 6.3), o.wall("auto_cupboard_low", "L", 2.9, tint="#8c8f8c")
    write(H, o.r, o.name("L"), o.hang("cas_upper_board_small", "L", 2.9, y=0.03, tint=WHITE), (("text", -0.5, 1.55, 0.4), ("curve", 0.6, 1.5, 0.4)), True)
    o = office(H, W, "office 411", cooler=0)                              # six along the walls, a long table between them
    places(o, [(0.46, 3.0, 90), (0.46, 4.75, 90), (0.46, 6.5, 90), (o.W - 0.46, 2.2, 270), (o.W - 0.46, 4.45, 270), (o.W - 0.46, 6.3, 270)], OAK, part="auto_desk")
    o.put("auto_table_meet", 3.25, 4.6, 90, tint=PALE), laid(o, 3.2, 4.2, 90, ("laptop", "papers")), laid(o, 3.3, 5.1, 90, ("books_pile", "papers"))
    for y in (4.05, 5.1):
        o.put("dorm_chair_arc", 2.35, y, 90, tint="#8a8f96"), o.put("dorm_chair_arc", 4.15, y + 0.1, 270, tint="#8a8f96")
    write(H, o.r, o.name("door"), o.hang("cas_upper_board", "door", 4.0, tint=SLATE), (("curve", -1.1, 1.5, 0.45), ("text", 0.1, 1.5, 0.45), ("vectors", 1.2, 1.5, 0.4))), o.hang(sky, "L", 1.5), o.hang(worlds, "R", 3.3), o.hang("map_wall", "R", 5.4), o.hang("noticeboard", "L", 4.0), o.hang("poster", "L", 5.7)
    o = office(H, W, "office 412", drop=0.5)                              # six behind low screens, each with his back to the next
    places(o, [(x, y, 0) for y in (4.1, 6.9) for x in (1.25, 3.2, 5.15)], PALE)
    for y in (3.55, 6.35):
        for x in (1.25, 3.2, 5.15):
            o.put("auto_panel", x, y + 0.99, 0, tint="#7d8b76")
    shelves(o, "door", 2.6, 3.6, 4.6), o.put("auto_cooler", 5.6, 0.25, 180), o.wall("auto_files", "R", 2.0, tint="#6f7a80"), o.hang(worlds, "L", 2.6), o.hang(spiral, "L", 5.5), o.hang("poster", "R", 4.1), o.hang("poster", "R", 5.0), o.hang("picture_abstract", "R", 6.9)
    o = office(H, W, "office 416A", drop=0.8)
    along(o, DARK, "#6b5a44", (1.9, 2.9, 3.9), "#6b5a44", second=False), o.wall("auto_files", "L", o.D - 3.1, tint="#6a6d66"), o.wall("auto_cupboard_low", "L", o.D - 4.9, tint="#8c8f8c"), o.hang("picture_landscape", "L", o.D - 4.9), o.on("books_pile", 0.25, o.D - 4.6, h=0.8), o.on("books_pile", 0.25, o.D - 5.2, h=0.8)
    o = office(H, W, "office 417")
    across(o, OAK, "#3c4450", 3, False, board=("s", ("triangle", -0.6, 1.5, 0.42), ("text", 0.5, 1.5, 0.42))), o.put("cas_upper_telescope", o.W - 0.62, 1.55, 205, tint="#e6e2d6")
    o = office(H, W, "office 417B", cooler=0)
    places(o, [(0.46, o.D - 1.35, 90), (o.W - 0.46, o.D - 1.55, 270), (0.46, o.D - 3.25, 90)], PALE), shelves(o, "R", o.D - 3.2, o.D - 4.2, tint=PALE), o.round(o.W - 0.68, 1.75, 2, "dorm_chair_arc", "#8a8f96", start=90), o.hang(sky, "L", 2.9), o.hang("auto_coats", "door", 3)
    o = office(H, W, "office 418")                                        # who keeps the instruments
    o.put("auto_table_bench", 0.55, o.D - 1.6, 90, tint=OAK), o.put("auto_stool", 1.35, o.D - 1.5, 270, tint=BLACK), o.put("auto_table_bench", 0.55, o.D - 3.7, 90, tint=OAK), o.put("auto_stool", 1.35, o.D - 3.9, 270, tint=BLACK)
    for y in (2.2, 3.5, 4.8):
        o.wall("cas_upper_rack", "R", y)
    o.desk(o.W - 0.46, o.D - 1.7, 270, "auto_desk", PALE), o.put("cas_upper_telescope", 0.75, 2.9, 40, tint="#8c3b36"), o.hang("tool_board", "L", o.D - 2.6, y=1.1), o.put("auto_boxes", 2.9, 0.55), o.hang(sky, "L", o.D - 4.9), o.hang(worlds, "L", 1.9), o.hang("poster", "R", 6.4)
    o = office(H, W, "office 418A")
    along(o, PALE, "#3c4450", (2.0, 3.0, 4.0, 5.0), "#3c4450", second=True), o.hang("picture_abstract", "L", 4.3), o.hang(spiral, "L", 2.7)
    # ---- the room from which the telescopes far away are driven: screens along the walls, one high up
    o = office(H, W, "observing room", drop=1.5)
    for wall, ys, a in (("L", (2.5, 4.3, 6.1, 7.85), 90), ("R", (1.2, 3.0, 4.8, 6.6), 270)):
        for k, y in enumerate(ys):
            x = 0.44 if wall == "L" else o.W - 0.44
            o.put("auto_table_pc", x, y, a, tint="#d9d6cc")
            for s in (-0.4, 0.4):
                if (k + (s > 0) + (wall == "R")) % 4:
                    o.put("auto_chair", x + (0.74 if wall == "L" else -0.74), y + s, a + 180 + o.rng.uniform(-25, 25), tint=BLACK)
            if k in (1, 2):
                o.wall("auto_tv", wall, y, y=0.45 if wall == "R" and k == 2 else 0.1)
    o.put("auto_table_meet", o.W / 2, 4.9, 90, tint=PALE), laid(o, o.W / 2, 4.5, 90, ("laptop", "papers")), laid(o, o.W / 2, 5.5, 90, ("mug", "books_open"))
    for y in (4.45, 5.35):
        o.put("dorm_chair_arc", o.W / 2 - 0.9, y, 90, tint="#5d7f8c"), o.put("dorm_chair_arc", o.W / 2 + 0.9, y + 0.1, 270, tint="#5d7f8c")
    o.hang(sky, "door", 3.0), o.hang(worlds, "door", 5.0), o.hang("auto_clock", "door", 4.0), o.hang("auto_clock", "door", 4.4), o.hang("auto_clock", "door", 4.8)
    o = office(H, W, "office 422")                                        # where pictures of the sky are worked at
    for y, a, x in [(3.1, 90, 0.44), (4.9, 90, 0.44), (6.7, 90, 0.44), (2.2, 270, o.W - 0.44), (4.0, 270, o.W - 0.44), (5.8, 270, o.W - 0.44)]:
        o.put("auto_table_pc", x, y, a, tint=PALE)
        for s in (-0.4, 0.4):
            o.put("auto_chair", x + (0.74 if a == 90 else -0.74), y + s, a + 180 + o.rng.uniform(-20, 20), tint=CLOTH[int(y + s) % 4])
    o.put("auto_plotter", 3.6, 0.55, 180), o.hang(spiral, "L", 4.0), o.hang(spiral, "R", 3.1), o.hang("noticeboard", "R", 5.2)
    o = office(H, W, "office 422B", cooler=0)
    across(o, DARK, BLACK, 3, False, "chair_library", False, None, x=1.5), o.put("auto_sofa_2", o.W - 0.52, 4.9, 270, tint="#4f6157"), o.put("auto_table_low", o.W - 1.45, 4.9, 90, tint=DARK), o.hang("picture_landscape", "R", 4.9), o.wall("auto_cupboard_low", "R", 2.6, tint="#6a4630"), o.hang(sky, "R", 2.6), o.put("auto_plant", o.W - 0.6, o.D - 1.0)
    lab_415(H, W)


def lab_415(H, W):
    """Benches of wood with grey tops, a rail with lenses on each, white stools, computers along the back, charts of the sky."""
    I, F = H.I, Front(H, "lab 415")
    r = F.r
    windows(H, W, r, 2, 1.0), line(H, r), band(H, r)
    boards(H, W, F, [(0, None, -1.3), (1, None, 2.0)], SLATE, ([("orbit", -1.0, 1.5, 0.55), ("text", 0.3, 1.5, 0.42), ("triangle", 1.25, 1.5, 0.38)], [("FOCUS FIRST", 0, 1.9, 0.09), ("text", 0, 1.4, 0.4)]))
    for d in (3.9, 7.0):
        for x in (3.0, 6.35):
            I.put(r, "cas_upper_bench", *F.P(d, x), 0)
            for s in (-0.55, 0.45):
                for q in (-1, 1):
                    I.put(r, "cds_stool", *F.P(d + s, x + 0.74 * q), 0 if q > 0 else 180, tint=WHITE)
    for x in (2.95, 4.65, 6.35):
        I.put(r, "auto_table_pc", *F.P(F.deep - 0.42, x), 270, tint="#d9d6cc")
    lectern(H, F, 2.2, 1.25), things(H, W, F, screen=-2.3, clock=False), I.put(r, "cas_upper_telescope", *F.P(8.95, 7.6), 20, tint="#e6e2d6")
    W.hang(r, "cas_upper_print_sky", "back", 46.0), W.hang(r, "cas_upper_print_worlds", "back", 48.5), W.hang(r, "cas_upper_print_spiral", "back", 50.3)


def fifth(H, W):
    """Fifth floor: a room for coffee before the lecture, seminars, two main offices, astronomers, the workshop beside the observatory's stair."""
    I, sky, spiral, worlds = H.I, "cas_upper_print_sky", "cas_upper_print_spiral", "cas_upper_print_worlds"
    o = office(H, W, "seminar lounge 500", drop=0.5)
    r, rng = o.r, o.rng
    o.wall("auto_pantry", "door", 4.1, tint="#7d8b76", tint2=OAK), o.put("table_folding", 4.1, 2.35, 0)
    for k in range(6):
        o.on(("cup_paper", "mug", "cup_paper")[k % 3], 3.5 + 0.13 * k, 2.3 + 0.1 * (k % 2), 40 * k)
    o.on("auto_laid_cafe", 4.65, 2.35)
    for x, y, n, t in ((1.2, 3.0, 3, 20), (3.35, 4.5, 4, 45), (1.25, 5.75, 3, 100)):
        o.round(x, y, n, "chair_sled", RED if n == 3 else "#5d7f8c", "auto_table_round", PALE, start=t), o.on("cup_paper", x + 0.1, y - 0.1)
    o.put("auto_sofa", o.W - 0.55, 7.0, 270, tint="#8c3b36"), o.put("auto_armchair", 5.0, 7.3, 120, tint="#5d7f8c"), o.put("auto_table_low", o.W - 1.55, 6.8, 90, tint=OAK), o.on("books_open", o.W - 1.5, 6.9, h=0.47)
    o.put("auto_sofa_2", 2.35, o.D - 0.75, 0, tint="#4f6157"), o.put("lamp_floor", 3.5, o.D - 0.45), o.put("auto_plant", 1.0, o.D - 0.7)
    o.hang(spiral, "L", 3.0), o.hang(sky, "L", 5.2), o.hang("noticeboard", "door", 2.2), o.hang(worlds, "L", 7.0), o.hang("auto_clock", "R", 3.3), o.wall("magazine_rack", "R", 1.7), o.wall("bookcase_low", "R", 2.9), o.put("auto_bin", 6.0, 0.3)
    o = office(H, W, "office 501", drop=0.6)
    along(o, OAK, "#5a3a3c", (1.9, 2.9, 3.9, 4.9), "#6b5a44", (("text", -0.9, 1.5, 0.45), ("orbit", 0.7, 1.5, 0.52))), o.round(2.75, 3.2, 3, "chair_dining", NAVY, "ninth_table_round", OAK, q=0.95, start=10)
    F = Front(H, "seminar room 502")                                      # forty tablet chairs, white boards
    windows(H, W, F.r, 1, 0.8), boards(H, W, F, [(0, None, -1.1), (1, None, 2.2)], WHITE, ([("TODAY 4:00", -0.9, 1.9, 0.11), ("text", -0.9, 1.4, 0.4), ("waves", 0.9, 1.5, 0.5)], [("text", 0, 1.5, 0.45)]))
    rows(H, F, "cas_upper_chair_tablet", 40, 2.35, 0.97, (4, 4), 14.55, aisle=1.0, tint="#37473f"), lectern(H, F, 14.5, 1.15, desk=False, wood=PALE, side=1.35), things(H, W, F, screen=-2.3, pictures=((spiral, "right", 16.2), (sky, "right", 18.2), (worlds, "right", 20.1)))
    # ---- space physics, and its two rooms
    o = office(H, W, "office 506", as_=dict(mirror=False))
    o.desk(1.3, 1.95, 270, "auto_desk", PALE, cloth=BLACK), o.wall("generic_pigeonholes", "R", 1.9), o.wall("cabinet_lateral", "R", 1.35), o.wall("cabinet_lateral", "R", 2.35), o.put("auto_copier", 5.55, 0.42, 180), o.put("dorm_chair_arc", 4.3, 0.42, 180, tint="#5d7f8c")
    o.hang(spiral, "L", 1.9), o.hang("noticeboard", "door", 1.7), o.hang(worlds, "win", 5.6), o.put("auto_plant", 0.6, 0.6)
    o = office(H, W, "office 506A", drop=0.5)
    o.desk(1.35, o.D - 1.75, 180, "auto_desk_l", OAK, back=0.78), o.put("chair_dining", 1.2, 1.9, 180, tint="#3d5548"), shelves(o, "R", 1.0, 1.98, 2.96), o.hang(sky, "L", 1.7)
    o = office(H, W, "office 506D", drop=0.9)
    o.desk(0.46, o.D - 1.3, 90, "auto_desk", DARK, cloth="#5a3a3c"), o.desk(o.W - 0.46, o.D - 1.3, 270, "auto_desk", DARK, cloth="#3d5548"), shelves(o, "R", 1.2, 2.18, tint=DARK), o.wall("auto_files", "L", 2.1, tint="#8c8f8c"), o.hang("poster", "L", 2.1, y=0.35)
    o = office(H, W, "office 508", drop=0.6)
    places(o, [(0.46, o.D - 1.35, 90), (o.W - 0.46, o.D - 1.35, 270), (0.46, o.D - 3.45, 90), (o.W - 0.46, o.D - 3.45, 270)], PALE), shelves(o, "R", 2.6, 3.58, tint=PALE), o.round(0.75, 2.7, 2, "dorm_chair_arc", "#5d7f8c", start=90)
    write(H, o.r, o.name("L"), o.hang("cas_upper_board_small", "L", 3.0, tint=WHITE), (("curve", -0.5, 1.5, 0.45), ("text", 0.6, 1.5, 0.4)), True)
    o = office(H, W, "office 513", drop=0.5)
    across(o, OAK, BLACK, 3, True, "chair_dining", False, ("w", ("waves", -0.5, 1.5, 0.45), ("text", 0.6, 1.5, 0.4)), NAVY), o.hang(spiral, "R", 3.1), o.hang("poster", "R", 1.7)
    # ---- astronomy
    o = office(H, W, "office 514", as_=dict(mirror=False))
    o.desk(5.3, 2.05, 90, "auto_desk", OAK, cloth=BLACK), o.wall("generic_pigeonholes", "L", 1.9), o.wall("auto_cupboard_low", "L", 1.9, tint="#6f7a80")
    o.put("auto_cooler", 0.28, 0.55, 90), o.hang(sky, "door", 4.7), o.hang("noticeboard", "door", 1.6), o.hang(worlds, "R", 1.9), o.put("auto_plant", 5.9, 0.62), o.wall("cabinet_file", "win", 0.5), o.wall("cabinet_file", "win", 1.0), o.put("dorm_chair_arc", 1.6, 0.42, 180, tint=RED)
    o = office(H, W, "office 514B", drop=0.5)
    o.desk(0.46, o.D - 1.3, 90, "auto_desk", OAK), o.put("auto_table_small", 0.46, o.D - 2.85, 90, tint=OAK), laid(o, 0.46, o.D - 2.9, 90), shelves(o, "R", 1.7, 2.68, 3.66), o.hang("picture_landscape", "L", o.D - 1.5)
    o = office(H, W, "office 514C", drop=1.0)
    o.desk(1.5, o.D - 1.75, 180, "auto_desk_l", DARK, back=0.78, cloth="#6b5a44"), o.put("chair_library", 2.3, 1.55, 200), shelves(o, "L", 1.7, 2.68, tint=DARK), o.hang(spiral, "R", 2.2)
    o = office(H, W, "office 515", drop=0.9)
    along(o, DARK, "#3d5548", (1.7, 2.7, 3.7, 4.7), "#4f6157", (("vectors", -1.0, 1.5, 0.42), ("text", 0.3, 1.5, 0.45), ("curve", 1.25, 1.5, 0.36)))
    o = office(H, W, "office 517", drop=0.4)
    places(o, [(0.46, o.D - 1.35, 90), (o.W - 0.46, o.D - 1.35, 270)], OAK), o.put("auto_table_meet", o.W - 0.7, 3.6, 90, tint=PALE), laid(o, o.W - 0.7, 3.3, 90, ("laptop", "papers")), laid(o, o.W - 0.7, 4.2, 90, ("books_open", "mug"))
    for y in (3.05, 4.1):
        o.put("dorm_chair_arc", o.W - 1.58, y, 90, tint="#8a8f96")
    shelves(o, "L", 2.1, 5.0), o.hang(sky, "L", 3.5), o.hang(worlds, "R", 3.6)
    o = office(H, W, "office 518", drop=0.8)
    across(o, PALE, "#5a3a3c", 2, False, "chair_sled", True, None, "#8a8f96"), o.put("auto_armchair", 2.55, 1.5, 300, tint="#8c3b36"), o.put("auto_table_low", 2.6, 2.8, 90, tint=PALE), o.hang(worlds, "R", o.D - 2.1), o.hang("picture_abstract", "R", 2.6), o.hang("poster", "L", 1.6)
    o = office(H, W, "office 519", drop=0.6)
    along(o, OAK, BLACK, (2.4, 3.4), "#3c4450", armchair=False), o.put("cas_upper_telescope", o.W - 0.65, o.D - 1.4, 170, tint="#2c3a58"), o.wall("auto_cupboard_low", "R", o.D - 3.2, tint="#6a4630"), o.hang(spiral, "R", o.D - 3.2), o.hang(sky, "L", 3.2), o.hang(worlds, "L", 5.2), o.round(o.W - 0.68, 1.1, 1, "dorm_chair_arc", "#5d7f8c", start=90)
    o = office(H, W, "office 524", cooler=1, drop=0.7)                    # twelve desks, a long table, a corner to sit
    for k, x in enumerate((1.75, 5.15, 8.55)):
        four(o, x, 6.55, 90, PALE, ("#5d7f8c", "#8a5a50", "#7d8b76")[k])
    o.put("auto_table_meet", 5.6, 2.55, 0, tint=OAK), laid(o, 5.2, 2.5, 0, ("laptop", "papers")), laid(o, 6.1, 2.6, 0, ("books_pile", "mug"))
    for k in range(3):
        for q in (-1, 1):
            o.put("dorm_chair_arc", 4.85 + 0.75 * k, 2.55 + 0.87 * q, 90 - 90 * q, tint="#8a8f96")
    o.put("auto_sofa", o.W - 0.55, 2.2, 270, tint="#4f6157"), o.put("auto_table_low", o.W - 1.55, 2.2, 90, tint=PALE), o.put("auto_armchair", 8.1, 0.75, 180, tint="#4f6157"), shelves(o, "L", 2.2, 3.2, 4.2, tint=PALE), o.wall("auto_books_low", "door", 6.0, tint=PALE), o.hang(worlds, "door", 6.0), o.put("auto_plant", o.W - 0.6, 0.65)
    write(H, o.r, o.name("door"), o.hang("cas_upper_board_small", "door", 3.6, tint=WHITE), (("text", -0.5, 1.5, 0.42), ("orbit", 0.6, 1.5, 0.4)), True), o.hang(spiral, "R", 2.2)
    # ---- the workshop beside the stair: no window, shelves of globes and instruments to the ceiling
    o = office(H, W, "workshop 520", as_=dict(mirror=False))
    for x in (1.75, 3.05, 4.35, 5.65):
        o.wall("cas_upper_rack", "win", x)
    o.put("auto_table_bench", 3.1, 0.52, 180, tint=OAK), o.hang("tool_board", "door", 3.1, y=1.1), o.put("auto_stool", 2.9, 1.25, 180, tint=BLACK), o.desk(5.3, 0.46, 180, "auto_desk", DARK, cloth=BLACK), o.put("cas_upper_telescope", 0.55, 2.4, 60, tint="#e6e2d6"), o.hang("auto_clock", "door", 5.3), o.hang(sky, "L", 1.5), o.hang("noticeboard", "R", 1.5)
    I.light(o.r, *o.P(3.2, 1.5), 2.3, 0.7)
    H.text(H.r["observatory stair 5"], "back", 44.75, 1.7, "OBSERVATORY: UP >", 0.09, 1.6)
    # ---- lab 521: tables and stools, things to measure with along the windows
    F = Front(H, "lab 521")
    r = F.r
    windows(H, W, r, None, 0.8), band(H, r, "walnut")
    boards(H, W, F, [(0, None, -1.3), (1, None, 1.9)], GREEN, ([("WHICH IS FARTHER", -0.8, 1.9, 0.09), ("triangle", -1.0, 1.4, 0.4), ("text", 0.4, 1.45, 0.42)], [("bars", 0, 1.5, 0.42)]))
    for k, (d, x) in enumerate(((4.1, 2.9), (4.1, 6.4), (7.3, 2.9), (7.3, 6.4))):
        for q in (-1, 1):
            I.put(r, "cds_desk", *F.P(d, x + 0.376 * q), 0 if q < 0 else 180)
            for s in (-0.38, 0.38):
                I.put(r, "stool_lab", *F.P(d + s, x + 1.02 * q), 0)
        for w, s, q in ((("microscope", -0.45, 0.1), ("balance", 0.35, -0.3)), (("globe_small", 0, 0), ("papers", -0.4, 0.2)), (("books_open", 0.3, 0.4), ("balance", -0.35, -0.1)), (("microscope", 0.4, -0.2), ("papers", -0.3, 0.3)))[k]:
            if w in I.kit.parts:
                I.put(r, w, *F.P(d + s, x + q), 30 * k, y=0.74, loose=True)
    for u in (51.5, 54.8):
        I.wall_put(r, "cabinet_lateral", "front", u)
    lectern(H, F, 7.4, 1.25), things(H, W, F, screen=2.0, clock=True), I.put(r, "auto_trolley", *F.P(F.deep - 0.6, 7.3), 90), W.hang(r, sky, "right", 3.6), W.hang(r, spiral, "right", 5.6), W.hang(r, "auto_cupboard", "back", 53.5, tint="#8c8f8c"), W.hang(r, "auto_cupboard", "back", 54.6, tint="#8c8f8c")


def sixth(H, W):
    """The storey on the roof: three offices under its low windows and the passage that leads to the door of the observatory."""
    I, r = H.I, H.r["hall 6"]
    windows(H, W, r, None, 0.35)
    for u in (43.6, 53.0, 59.2):
        I.put(r, "bench_wood", u, 11.47, 180)
    for part, u in (("cas_upper_print_worlds", 47.7), ("cas_upper_print_spiral", 52.4), ("cas_upper_print_sky", 54.4), ("noticeboard", 60.3), ("auto_photo_row", 43.3)):
        W.hang(r, part, "front", u)
    W.hang(r, "auto_coats", "front", 58.9), I.put(r, "auto_plant", 61.3, 13.9), I.put(r, "cas_upper_telescope", 48.25, 13.7, 180, tint="#e6e2d6")
    W.hang(r, "extinguisher", "front", 61.4)
    o = office(H, W, "office 603", drop=0.4)
    across(o, OAK, "#3c4450", 0, False, "chair_dining", False, None, NAVY, 2.3), shelves(o, "L", 1.9, 2.9, 3.9), o.hang("cas_upper_print_spiral", "door", 3.2), o.round(4.3, 1.5, 3, "chair_dining", NAVY, start=30), o.put("auto_plant", o.W - 0.65, o.D - 0.75)
    o = office(H, W, "office 604", as_=dict(mirror=False), drop=0.6)
    places(o, [(0.46, 2.3, 90), (0.46, 4.2, 90), (o.W - 0.46, 2.3, 270), (o.W - 0.46, 4.2, 270)], PALE), o.put("auto_table_meet", o.W / 2, 3.7, 90, tint=OAK), laid(o, o.W / 2, 3.3, 90, ("papers", "laptop")), laid(o, o.W / 2, 4.2, 90, ("books_pile", "mug"))
    for q in (-1, 1):
        o.put("dorm_chair_arc", o.W / 2 + 0.88 * q, 3.7, 270 if q > 0 else 90, tint="#8a8f96")
    shelves(o, "door", 1.3, 4.5, 5.5), o.hang("cas_upper_print_sky", "L", 2.3), o.hang("cas_upper_print_worlds", "R", 2.6)
    o = office(H, W, "office 605", as_=dict(mirror=False), drop=0.3)
    four(o, 2.1, 3.6, 90, OAK, "#5d7f8c"), o.desk(o.W - 0.46, 1.6, 270, "auto_desk", OAK, cloth=BLACK), o.desk(o.W - 0.46, 3.7, 270, "auto_desk", OAK, cloth=RED), o.put("auto_table_bench", 5.9, o.D - 0.75, 0, tint=PALE), o.put("auto_stool", 5.7, o.D - 1.6, 180, tint=BLACK), o.on("microscope", 6.3, o.D - 0.75, h=0.9)
    o.put("cas_upper_telescope", 4.3, o.D - 1.3, 15, tint="#8c3b36"), shelves(o, "door", 6.0, 7.0), o.hang("cas_upper_print_spiral", "door", 2.2), o.hang("cas_upper_print_sky", "R", 2.7)


# ---- washrooms, corridors, window bays -----------------------------------------------------------------------------------

def washrooms(H, W):
    I = H.I
    men, women, all_ = (H.r[f"washroom {n} 2"] for n in ("men", "women", "all"))
    for r, wall, vs, wash in ((men, "right", (16.35, 17.3, 18.25, 19.2), "left"), (women, "left", (15.0, 15.95, 16.9, 17.85, 18.8), "right")):
        for k, v in enumerate(vs):
            I.wall_put(r, "wc_stall_end" if k == (0 if wall == "right" else len(vs) - 1) else "wc_stall", wall, v, tint="#7f8f88")
        windows(H, W, r, None, 1.6)
    for v in (17.6, 18.4, 19.2, 20.0):
        I.wall_put(men, "urinal", "left", v)
    I.wall_put(men, "basins_pair", "left", 15.6, tint="#d8d6d0"), I.wall_put(men, "dispenser_towel", "left", 14.5), I.put(men, "bin_swing", 8.75, 14.05, 90), I.wall_put(men, "hand_dryer", "right", 14.6)
    I.wall_put(women, "basins_row", "right", 16.6, tint="#d8d6d0"), I.wall_put(women, "dispenser_towel", "right", 15.1), I.wall_put(women, "hand_dryer", "right", 18.3), I.put(women, "bin_swing", 15.75, 14.55, 270), I.wall_put(women, "mirror_full", "right", 19.3)
    I.wall_put(all_, "wc", "right", 15.0), I.wall_put(all_, "grab_rail", "back", 7.75), I.wall_put(all_, "basin_wall", "left", 14.7), I.wall_put(all_, "mirror_wall", "left", 14.7), I.wall_put(all_, "changing_table", "left", 13.65), I.wall_put(all_, "dispenser_towel", "back", 6.35), I.put(all_, "bin_swing", 6.45, 15.3, 0, loose=True)


def corridors(H, W):
    """Lockers wherever a wall is free; between them what hangs and stands in such a corridor. 1.5 m and more stay free."""
    I = H.I
    for k in (1, 2, 3, 4):
        lift, west, east = H.corridor(k, 5), H.corridor(k, 30), H.corridor(k, 70)
        for r in (west, east, lift):                           # the small plates beside the doors
            for wall in ("front", "back"):
                for *_, o in r.openings[I._on_wall(r, wall, None)[0]]:
                    if o.kind == "door":
                        a, b = sorted((o.pa[0][0], o.pa[1][0]))
                        W.book(r, wall, (a + b) / 2, (b - a) / 2 + 0.46, 1.4, 1.7)
        put = lambda r, part, wall, u, **o: W.hang(r, part, wall, u, **o)
        # first what has its place; the same kinds on no two floors at the same spot
        put(west, "extinguisher_cabinet", "front", 30.9), put(west, "extinguisher_cabinet", "back", 62.3), put(east, "extinguisher_cabinet", "front", 76.2), put(west, "alarm_pull", "back", 32.6), put(east, "alarm_pull", "back", 63.5)
        put(west, "fountain", "back", (14.0, 19.2, 32.2, 31.9)[k - 1]), put(west, "auto_clock", "front", (37.9, 38.2, 36.5, 38.8)[k - 1]), put(east, "fountain", "back", (81.0, 72.5, 74.5, 69.0)[k - 1])
        for part, r, wall, u in ({1: (("noticeboard_large", west, "back", 20.5), ("noticeboard", west, "front", 21.5), ("noticeboard_large", west, "front", 45.5), ("auto_pins", west, "back", 41.5), ("poster", west, "back", 54.0), ("poster", west, "back", 55.0), ("noticeboard_large", east, "front", 70.8), ("auto_pins", east, "back", 77.5), ("poster", east, "front", 82.0)),
                                  2: (("auto_pins", west, "front", 21.2), ("noticeboard_large", west, "back", 11.5), ("noticeboard", west, "back", 27.0), ("poster", west, "back", 28.3), ("noticeboard_large", west, "back", 49.5), ("cas_upper_showcase", west, "front", 52.0), ("auto_pins", east, "front", 76.3), ("poster", east, "back", 68.0), ("poster", east, "back", 69.0), ("noticeboard", east, "back", 78.3)),
                                  3: (("noticeboard_large", west, "front", 38.6), ("noticeboard_large", west, "back", 12.5), ("auto_pins", west, "front", 20.0), ("cas_upper_showcase", west, "back", 40.5), ("cas_upper_print_sky", west, "front", 46.3), ("cas_upper_print_worlds", west, "front", 48.9), ("cas_upper_print_spiral", west, "back", 53.0), ("noticeboard", west, "front", 55.0), ("cas_upper_showcase", east, "front", 71.0), ("cas_upper_print_spiral", east, "front", 76.5), ("cas_upper_print_worlds", east, "back", 75.5), ("noticeboard", east, "back", 82.5), ("poster", east, "front", 82.0)),
                                  4: (("cas_upper_print_worlds", west, "back", 11.5), ("noticeboard", west, "back", 21.7), ("cas_upper_showcase", west, "front", 21.2), ("cas_upper_print_sky", west, "back", 26.5), ("cas_upper_print_spiral", west, "front", 44.8), ("cas_upper_showcase", west, "back", 44.0), ("cas_upper_print_worlds", west, "back", 50.0), ("auto_pins", west, "back", 54.5), ("cas_upper_print_sky", west, "front", 55.0), ("noticeboard_large", east, "front", 71.0), ("cas_upper_print_spiral", east, "back", 71.5), ("cas_upper_print_worlds", east, "front", 82.0))}[k]):
            put(r, part, wall, u)
        for r, wall, u in ({1: ((west, "back", 52.4), (west, "front", 19.0), (east, "front", 76.0)), 2: ((west, "front", 26.5), (west, "back", 21.0), (east, "back", 73.5)), 3: ((west, "back", 30.3), (west, "front", 25.5), (east, "front", 76.2)), 4: ((west, "front", 26.2), (west, "back", 52.5), (east, "back", 73.8))}[k]):
            half = 0.72                                        # a bench under what hangs there
            for a, b in H.free(r, wall, 0, 0.9):
                if a + half < u < b - half and W.room(r, wall, 0.0, 0.6) and any(c <= u - half and u + half <= d for c, d in W.room(r, wall, 0.0, 0.6)):
                    W.book(r, wall, u, half + 0.03, 0.0, 0.9), I.put(r, "bench_wood", u, r.rect[1] + 0.24 if wall == "front" else r.rect[3] - 0.24, 180 if wall == "front" else 0)
                    break
        lockers = {1: ((west, "front", 8, 63), (west, "back", 8, 63), (east, "front", 63, 88), (east, "back", 63, 88)), 2: ((west, "front", 8, 63), (west, "back", 8, 63), (east, "front", 63, 88), (east, "back", 63, 80)),
                   3: ((west, "front", 13.5, 31), (west, "back", 15, 33), (west, "front", 57, 63), (west, "back", 54, 63), (east, "front", 78, 88)), 4: ((west, "front", 11.5, 20), (west, "front", 49, 63), (west, "back", 52, 61), (east, "front", 64, 79), (east, "back", 74, 88))}[k]
        for r, wall, lo, hi in lockers:
            for a, b in W.room(r, wall, 0.0, 2.3):
                a, b = max(a, lo), min(b, hi)
                if b - a > 1.24:
                    H.lockers(r, wall, a, b)
        put(lift, "noticeboard", "front" if k % 2 else "back", 7.3 if k % 2 else 5.5), I.put(lift, "bin_recycling", 7.4, 9.8, 180), put(lift, "switch", "back", 7.3)
        I.sign(lift, "back", 5.6 if k == 1 else 4.1, 1.95 if k > 1 else 2.45, 1.5, 0.3, f"FLOOR {k + 1}", board="cas_plate", mat="paint_white") if k != 1 else H.text(lift, "back", 5.6, 2.45, "FLOOR 2", 0.16, 1.5, "cas_plate")
        H.text(west, "front", 31.0, 2.62, {1: "< 201 - 208   211 - 220 >", 2: "< 303 - 312   313 - 320 >", 3: "< 400 - 406   411 - 422 >", 4: "< 500 - 514   513 - 524 >"}[k], 0.09, 1.3)


def bays(H, W):
    """The window bay over the entrance, on every floor another: two sofas, a counter to read at, armchairs round a board, a look at the sky."""
    I = H.I
    for k in (1, 2, 3, 4):
        r = H.r[f"window bay {k + 1}"]
        rng = H.b.rng(f"bay {k}")
        u0, v0, u1, v1 = r.rect
        c = (u0 + u1) / 2
        windows(H, W, r, None, 0.3)
        if k == 1:
            I.put(r, "auto_sofa", u0 + 0.48, 3.3, 90, tint="#8c3b36"), I.put(r, "auto_sofa", u1 - 0.48, 3.3, 270, tint="#8c3b36"), I.put(r, "auto_table_low", c, 3.3, 90, tint=OAK), I.put(r, "cup_paper", c, 3.5, y=0.47, loose=True)
            I.put(r, "auto_sofa_2", u0 + 0.48, 6.2, 90, tint="#5d7f8c"), I.put(r, "auto_table_round", u1 - 0.55, 6.1, tint=PALE)
            for s in (-1, 1):
                I.put(r, "chair_sled", u1 - 0.55, 6.1 + 0.78 * s, 180 if s < 0 else 0, tint="#5d7f8c")
            I.put(r, "auto_plant", u0 + 0.6, 1.75), W.hang(r, "picture_abstract", "left", 3.3), W.hang(r, "noticeboard_large", "right", 7.6), W.hang(r, "picture_abstract", "right", 3.3)
        elif k == 2:
            for v in (2.3, 4.1, 5.9):
                I.wall_put(r, "ninth_ledge_high", "left", v, tint=OAK)
                for s in (-0.5, 0.35):
                    I.put(r, "ninth_stool", u0 + 0.78, v + s, 270 + rng.uniform(-15, 15), tint="#ecebe4")
                I.put(r, ("laptop", "books_open", "books_pile")[int(v) % 3], u0 + 0.28, v - 0.4, 90, y=1.06, loose=True)
            for v in (2.6, 4.0, 5.4):
                I.put(r, "auto_armchair", u1 - 0.5, v, 270, tint="#4f6157")
            I.put(r, "auto_table_low", u1 - 1.3, 3.3, 90, tint=PALE), W.hang(r, "map_wall", "right", 4.0), I.put(r, "auto_plant", u1 - 0.6, 7.4), W.hang(r, "noticeboard", "left", 8.0)
        elif k == 3:
            for (u, v), t in zip(((c, 3.4), (c - 0.1, 6.0)), ("#3d5548", "#6b4a3a")):
                I.put(r, "ninth_table_round", u, v, tint=OAK)
                for q in range(3):
                    a = math.radians(120 * q + 40)
                    I.put(r, "dorm_chair_arc", u + 0.92 * math.cos(a), v + 0.92 * math.sin(a), math.degrees(a) + 270, tint=t)
                I.put(r, "books_open", u + 0.1, v, 70, y=0.745, loose=True)
            W.hang(r, "cas_upper_print_sky", "left", 3.5), W.hang(r, "cas_upper_print_worlds", "right", 4.6), W.hang(r, "noticeboard", "left", 7.0), I.put(r, "auto_plant", u1 - 0.6, 7.9)
        else:
            I.put(r, "cas_upper_telescope", c + 0.1, 2.3, 10, tint="#e6e2d6")
            for v in (4.3, 6.0):
                I.put(r, "auto_sofa_2", u0 + 0.48, v, 90, tint="#2c3a58")
            I.put(r, "auto_table_low", u0 + 1.4, 5.1, 90, tint=DARK), W.hang(r, "cas_upper_showcase", "right", 5.0), W.hang(r, "cas_upper_print_spiral", "left", 5.1), I.put(r, "auto_plant", u1 - 0.6, 7.7), I.put(r, "globe", u1 - 0.45, 3.4)


def build(H):
    """H: House in cas.py."""
    W = Walls(H)
    classrooms(H, W), fourth(H, W), fifth(H, W), sixth(H, W), washrooms(H, W), bays(H, W), corridors(H, W)
