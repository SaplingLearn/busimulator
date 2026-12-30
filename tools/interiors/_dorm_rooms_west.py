"""The rooms of the large student halls in the west (dorms_west.py draws the plans): lobbies with a guard's desk and gates, lift
halls whose lifts do not come, letter boxes, laundries, lounges, games. What is known of each: refs/survey/dorms-inside-west.md.

Every hall has its own colours, seats and lamps; the functions here take them, so that no two halls look alike.
"""
import math

from ._west_rooms import auto, room
from ._auto.tools import along, around, basics, corner, lights, settle, wall_things

HOMES = "RESIDENTS ONLY"


# ---- small things ------------------------------------------------------------------------------------------------

def quad_floor(D, mat, u0, v0, u1, v1, y=.004):
    """A field of another colour in the floor: a stripe of the carpet, a line of dark tiles, a mat."""
    m, y = D.I.mesh(D.r), D.r.y + y
    m.box(mat, u0, y - .003, v0, u1, y, v1, "-y-x+x-z+z")


def stripes(D, mats, wide=.5, across="v"):
    """The carpet's stripes, wall to wall; every third one is the floor itself."""
    u0, v0, u1, v1 = (q + s for q, s in zip(D.r.rect, (.02, .02, -.02, -.02)))
    a, z = (v0, v1) if across == "v" else (u0, u1)
    k, x = 0, a
    while x + .2 < z:
        w = wide * (1.0, .45, .7, .3)[k % 4]
        e = min(z, x + w)
        m = (None, *mats)[k % (len(mats) + 1)]
        if m:
            quad_floor(D, m, *((u0, x, u1, e) if across == "v" else (x, v0, e, v1)))
        x, k = e, k + 1


def words(D, text, e, t, y, w, h, mat="trim_dark", board=None):
    """Plain letters on wall e, their middle t along it."""
    a, _, _, d, n = D.r.edge(e)
    axis = 0 if abs(d[0]) >= abs(d[1]) else 1
    D.I.sign(D.r, e, a[axis] + d[axis] * t, y, w, h, text, mat=mat, board=board)


def lifts(D, e, ts, sign=True):
    """Lift doors in wall e that never open for a guest, a line of words between them."""
    for t in ts:
        D.wall("lift_front", t, e, front=.3, step=.02)
    if sign:
        words(D, HOMES, e, (min(ts) + max(ts)) / 2 + (0 if len(ts) % 2 == 0 else (ts[1] - ts[0]) / 2 if len(ts) > 1 else 1.5), 1.62, .92, .15, board="laminate_white")


def gates(D, at, lo, hi, axis="u", pitch=1.0, tint=None):
    """A row of gates that stand open, across the way: axis u: one walks along u, the cabinets stand at u = at, from v = lo to hi."""
    n = max(2, int((hi - lo) / pitch) + 1)
    x0 = (lo + hi - pitch * (n - 1)) / 2
    for k in range(n):
        x = x0 + pitch * k
        D.spot("wd_gate", *((at, x) if axis == "u" else (x, at)), 90 if axis == "u" else 0, force=True)
    return x0, x0 + pitch * (n - 1)


def rail(D, p, q, h=.98, mat="stainless"):
    """A low rail from p to q (along u or v): one goes through the gates, not beside them."""
    m, y = D.I.mesh(D.r), D.r.y
    u0, u1, v0, v1 = min(p[0], q[0]) - .02, max(p[0], q[0]) + .02, min(p[1], q[1]) - .02, max(p[1], q[1]) + .02
    for a in (.42, h - .04):
        m.box(mat, u0, y + a, v0, u1, y + a + .04, v1)
    for u, v in (p, q):
        m.box(mat, u - .022, y, v - .022, u + .022, y + h, v + .022, "-y")
    D.I._fence(p, q, y, y + h)


def desk(D, u, v, a, wood, top="#3A3C3E", chairs=1):
    """The guard's desk, its front towards a."""
    p = D.spot("dw_guard_counter", u, v, a, tint=wood, tint2=top)
    for x in (-.45, .6)[:chairs]:
        D.at(p, "auto_chair", x, -.95, 0, tint="#3A3C3E")
    return p


def pillars(D, part, spots, tint, foot):
    for u, v in spots:
        D.spot(part, u, v, 0, tint=tint, tint2=foot)


def table_set(D, u, v, wood, chair, cloth, n=4, part="auto_table_round"):
    t = D.spot(part, u, v, 0, tint=wood)
    around(D, t, chair, n, cloth, laid="none" if chair.startswith("dw_") else None)
    return t


# ---- rooms many halls have, each in its own dress ----------------------------------------------------------------

def lift_hall(D, walls, sign=True, lamp=("auto_down", 2.0, 2.0, None), pad=0.0):
    """walls: {side: number of lifts, or how far along that wall each stands}"""
    P, R, c = room(D, "corridor")
    lights(P, R, c, *lamp)
    for side, n in walls.items():
        e = max(R.side(side), key=lambda e: R.r.edge(e)[2])
        L = R.r.edge(e)[2]
        lifts(R, e, n if isinstance(n, tuple) else [pad + (L - pad) * (k + .5) / n for k in range(n)], sign)
    basics(P, R, c, heat=False, blinds=False, clock=False, bin_=False, exting=True)
    R.finish()


def laundry(D, washer="#F2F2EE", dryer="#F2F2EE", island=True, table="#E8E4DA", chair="#5D7480", most=16):
    """Washers in a long row (back to back down the middle where there is room), dryers in towers on the walls, a table to fold on."""
    P, R, c = room(D, "copy")
    lights(P, R, c, "auto_strip", 3.0, 2.8)
    u0, v0, u1, v1 = R.r.rect
    longw = u1 - u0 >= v1 - v0
    es = [e for e in R.walls(blank=True) if R.r.edge(e)[2] > 3]
    n = 0
    for e in es[:2 if island else 1]:
        n += len(along(R, "dw_dryer_stack", e, gap=.01, front=1.0, most=(most // 2 - n if island else most // 2), tint=dryer))
    if island:
        L = (u1 - u0 if longw else v1 - v0) - 3.4
        m = max(2, min(most // 2, int(L / .72)))
        for k in range(m):
            x = -.36 * (m - 1) + .72 * k
            for s in (-1, 1):
                p = ((u0 + u1) / 2 + x, (v0 + v1) / 2 + .05 * s) if longw else ((u0 + u1) / 2 + .05 * s, (v0 + v1) / 2 + x)
                R.spot("dw_washer_front", *p, (180 if s > 0 else 0) if longw else (90 if s > 0 else -90), tint=washer)
    else:
        for e in es[1:2] or es[:1]:
            along(R, "dw_washer_front", e, gap=.01, front=1.0, most=most // 2, tint=washer)
    R.wall("auto_table_bench", "mid", front=.9, tint=table)
    for e in R.walls():
        along(R, "auto_shell", e, gap=.12, front=.6, most=3, tint=chair)
    R.wall("auto_vending", "corner", front=.8, tint=chair), R.wall("auto_bins", "corner", front=.5)
    wall_things(P, R, c, ("dw_poster_board",), 1)
    basics(P, R, c, exting=True, blinds=False, bin_=False, heat=False)
    R.finish()


def mail(D, metal="#9A9EA0", n=4, counter="#B98B5E", tables=1, parcels=3, aisle=0, copiers=0):
    """Walls of letter boxes, lockers for parcels, a counter where the big ones are handed out."""
    P, R, c = room(D, "copy")
    lights(P, R, c, "auto_strip", 3.0, 2.8)
    es = [e for e in R.walls(blank=True) if R.r.edge(e)[2] > 2.6]
    k = 0
    for e in es:
        k += len(along(R, "dw_letterboxes", e, gap=.02, front=1.0, most=min(3, n - k), tint=metal, lo=.1)) if k < n else 0
    for _ in range(copiers):                                # where residents print
        R.wall("auto_copier", "any", es, front=.9)
    p = 0
    for e in es:
        p += len(along(R, "parcel_lockers", e, gap=.03, front=1.0, most=parcels - p)) if p < parcels else 0
    if counter:
        for e in es:
            q = R.wall("auto_counter", "mid", e, gap=1.35, front=1.1, tint=counter, tint2="#E8E4DA")
            if q:
                R.on(q, "parcels", .1, 0, 0, top=R.box("auto_counter")[3])
                R.wall("auto_shelf", q["behind"][1], e, front=.4, tint=counter)
                break
    u0, v0, u1, v1 = R.r.rect
    for k in range(aisle):                                  # two rows back to back in the middle
        for s in (-1, 1):
            R.spot("dw_letterboxes", (u0 + u1) / 2 + .02 * s, (v0 + v1) / 2 + 2.42 * (k - (aisle - 1) / 2), 90 * s, tint=metal)
    for i in range(tables):
        t = R.spot("auto_table_bench", u0 + (u1 - u0) * (i + .5) / tables, (v0 + v1) / 2, 0, tint="#C9A06C")
        R.on(t, "parcels", .3, 0, 0, top=R.box("auto_table_bench")[3]) if t else None
    wall_things(P, R, c, ("dw_poster_board", "auto_pins"), 2)
    R.wall("auto_bins", "corner", front=.5)
    basics(P, R, c, exting=True, blinds=False, bin_=False, heat=False)
    R.finish()


def music(D, wood="#5A2E20", wall_="#C9A06C"):
    """A piano by the window, music stands, a few chairs to listen."""
    P, R, c = room(D, "practice")
    lights(P, R, c, "auto_down", 1.7, 1.6)
    p = R.wall("auto_piano", "mid", R.walls(blank=True), front=1.2, tint=wood)
    R.at(p, "piano_bench", 0, 1.0, 180, tint=wood)
    u0, v0, u1, v1 = R.r.rect
    for k in range(3):
        q = R.near_to(u0 + (u1 - u0) * (.3 + .2 * k), (v0 + v1) / 2, .5)
        if q:
            s = R.spot("music_stand", *q, 180)
            R.at(s, "auto_shell", 0, -.7, 0, tint="#3A3C3E")
    R.wall("guitar", "any", front=.2)
    for e in R.walls(blank=True)[:3]:
        R.wall("auto_print", "any", e, front=0, step=.3, tint=wall_, tint2="#E3DBC9")
    along(R, "auto_shell", R.walls()[0], gap=.12, front=.6, most=3, tint="#8C3B34")
    basics(P, R, c, exting=True, plants=1, heat=False)
    R.finish()


def bikes(D, tints=("#3E6A8C", "#A8322C", "#3A3C3E", "#4C7A58", "#C99A3B"), most=18):
    """Rows of stands with bicycles, a pump and a bench for repairs."""
    P, R, c = room(D, "copy")
    lights(P, R, c, "auto_strip", 3.4, 3.0)
    n = [0]

    def one(u, v, i, j):
        if n[0] % 4 == 3:                                    # a stand that is free
            q = R.spot("auto_bike_stand", u, v, 0)
        else:
            q = R.spot("auto_bicycle", u, v, 90, tint=tints[n[0] % len(tints)])
        n[0] += 1
        return bool(q)
    R.field(.95, 2.5, one, most=most)
    R.wall("workbench", "mid", front=.8)
    wall_things(P, R, c, ("dw_poster_board",), 1)
    basics(P, R, c, exting=True, blinds=False, heat=False)
    R.finish()


def own_room(D, cover="#2F3F5C", wood="#C9A06C", n=2):
    """A student's own room, seen through its window only."""
    P, R, c = room(D, "office")
    lights(P, R, c, "auto_down", 3.0, 3.0)
    for k in range(n):
        R.wall("dw_bed", "corner", front=.4, tint=(cover, "#8C3B34", "#5D7480")[(k + len(D.r.name)) % 3], tint2=wood)
        t = R.wall("auto_desk", "any", front=.75, tint=wood)
        R.at(t, "auto_chair", 0, .75, 180, tint="#3A3C3E")
        R.wall("dw_wardrobe", "any", R.walls(blank=True), front=.5, tint=wood)
    for _ in range(3):
        R.wall("auto_print", "any", R.walls(blank=True), front=0, step=.3, tint="#C99A3B", tint2="#5D7480")
    basics(P, R, c, clock=False, bin_=False)
    R.finish()


def office(D, tint="#C9A06C"):
    auto(D, "office")


def print_room(D, wood="#C9A06C", cloth="#5D7480"):
    """Screens along the walls, the printers, a high table to staple at."""
    P, R, c = room(D, "pc")
    lights(P, R, c, "auto_strip", 3.0, 2.8)
    es = R.walls(blank=True)
    for t in along(R, "auto_table_pc", es[0], gap=.05, front=1.1, most=4, tint=wood):
        R.at(t, "auto_chair", 0, R.box("auto_table_pc")[5] + .4, 180, tint=cloth)
    for e in es[1:]:
        if len(along(R, "auto_copier", e, gap=.3, front=.9, most=2)):
            break
    u0, v0, u1, v1 = R.r.rect
    R.spot("auto_table_bench", (u0 + u1) / 2, v0 + (v1 - v0) * .3, 90 if v1 - v0 > u1 - u0 else 0, tint=wood)
    wall_things(P, R, c, ("dw_poster_board", "auto_pins"), 2)
    basics(P, R, c, exting=True)
    R.finish()


def v1_lobby(D):
    """Student Village I: a carpet in dark red, white pillars on feet of maple, large plants, a desk between two rows of gates. The
    real one is two storeys high and has a stair with rails of glass; the storey above stays closed here."""
    P, R, c = room(D, "lobby")
    u0, v0, u1, v1 = R.r.rect
    lights(P, R, c, "auto_dome", 3.0, 3.0, "#E8D9BE")
    for v in (19.0, 25.2, 34.6, 40.4):
        quad_floor(R, "dw_carpet_wine_b", u0 + 1.9, v - .35, u1 - 1.9, v + .35)
    desk(R, 36.9, 29.9, 270, "#D3A366", "#4A2A24", 2)
    for v in (26.4, 33.4):
        a, z = gates(R, v, 32.9, 36.1, axis="v")
        rail(R, (u0 + .05, v), (a - .12, v)), rail(R, (z + .12, v), (u1 - .05, v))
    pillars(R, "dw_pillar_low", ((33.0, 20.2), (36.6, 20.2), (33.0, 38.9), (36.6, 38.9)), "#F2EFE6", "#D3A366")
    e = max(R.side("right"), key=lambda e: R.r.edge(e)[2])
    a = R.r.edge(e)[0]
    lifts(R, e, [abs(v - a[1]) for v in (39.3, 40.9)])
    for v, q in ((18.6, 0), (24.4, 0), (35.6, 0), (41.0, 180)):
        t = R.spot("auto_table_low", 34.8, v, 0, tint="#D3A366")
        for x, k in ((-1.15, 90), (1.15, 270)):
            R.at(t, "auto_armchair", x, 0, k, tint="#7A2E30")
    for _ in range(4):
        corner(R, "auto_tree", "#D3A366")
    for v in (28.0, 31.8):
        R.spot("auto_tree", u1 - .7, v, 0, tint="#D3A366")
    wall_things(P, R, c, ("dw_poster_board", "auto_tv", "auto_painting"), 4)
    basics(P, R, c, heat=False, blinds=False, exting=True)
    R.finish()
