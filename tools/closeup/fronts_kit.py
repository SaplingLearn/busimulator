"""Entrances, lobby fronts and blank walls for the bare fronts (the fronts_*.py modules).

Three calls put the parts of kit.py together the way a front needs them. This module builds nothing by itself;
fronts_first.py uses all three on two buildings and is the example to copy.

    from . import kit as K, fronts_kit as F
    BUILDINGS = {"way/1"}
    def finish(mesh, b, ctx, vols, top):
        w = K.Wall(p, q)                                    # the wall, outside on the right of p -> q
        q = F.entrance(mesh, ctx, w, 9.0, "s22s", kind="canopy", lamps=4)
        F.lobby_front(mesh, ctx, w, [(1.0, q.u0, 4), (q.u1, 18.0, 4)], .15, 3.6, bars=(q.y1,))
        F.bare_wall(mesh, ctx, side, [("door", 6.0), ("lamp", 14.0), ("pipe", .3, {"top": 11.5})], base=.4, coping=12.0)
        F.bare_wall(mesh, ctx, back, F.typical(b, back, 11.5), base=.4)      # nothing known: ordinary things, ESTIMATE

Where things go. Everything is placed on a Wall in metres: u along it, y up, o out. What blocks the way or has a
silhouette (canopy, portal, bollards) goes to the main mesh, what reads from 15 to 150 m to mesh.detail, the small parts
to mesh.close. A building's detail tier may not grow: take out first what a call replaces (K.take, K.clear_box), or
give far=False. Costs are at each call; look at the front with tools/check_closeup.py --area <module>.

Look first. Take the order of things from a photograph or refs/survey and write there what you saw; only what nobody
could see comes from typical(), and the module says ESTIMATE. No names, numbers or signs: the signs team puts those on.
Glass: pass the building's own pane (glass=) and leave its look to the glass shader. Night: entrance() lights its
lamps and the panes of its doors, bare_wall() the lamps over doors and yards; times are hours on the 12..36 axis.
"""
from . import kit as K
from .generic_walls import Room

G = None
PLAIN = {"glass_door": (42, 50, 62)}                   # the glass_dark of a door

DRESSED = []                        # the walls bare_wall() has dressed, each (middle, out of it, length): bare_walls.py leaves them alone
LEAF_JAMB = .055                    # the metal between two leaves in door_bank()


# ---- the way in ------------------------------------------------------------------------------------

def entrance(mesh, ctx, w, u, plan="2", kind="canopy", y=0.0, width=.95, height=2.25, transom=.5, side=.5, mat="kit_bronze", metal="kit_steel",
             glass="glass_dark", shell=None, kick=True, opener=True, lamps=3, lit="lit_soft", hours=(15.5, 24.0), far=True, pane=True,
             depth=1.6, over=.6, thick=.22, edge=None, rods=0,
             head=None, jamb=.4, lintel=.4, splay=(0.0, 0.0), front=1.0, back=0.0, infill="kit_bronze", mat_out=None):
    """A bank of glazed doors centred on u, what shelters it, its lamps, its threshold and mat, lit at night.
    Returns the Rect it takes on the wall: give it to lobby_front() as the end of a bay, or as a gap.

    plan, width, height, transom, side, mat, metal, glass: as in kit.door_bank() ("s22s": two pairs between sidelights).
    kick: metal plates at the foot of the leaves; opener: the push plate beside the doors.
    kind "canopy": a flat slab `depth` deep, `over` wider than the doors at each side, `lamps` in its soffit, rods.
         "portal": a deep frame round the doors, from `back` behind the wall w to `front` before it, its opening `head`
         high; jambs `jamb` wide, a lintel, each foot set in by splay (left, right); infill closes it round the doors.
         "doors": the doors alone, where canopy or recess is there already.
    shell: material of the canopy or the portal. edge: the canopy's metal edge. mat_out: how far the mat lies out.
    lit: "lit_soft" and wide "lit_warm" panes count as a shop's and are always lit in the evening; for "lit_neutral" and "lit_cool"
    the game draws lots, window by window (src/citylights-windows.js), and doors may stay dark.
    pane=False: w is a sheet of glass with a light of its own; that light shines through the doors, nothing is added.
    far=False: no plain copy on the detail tier. Triangles main / detail / close for a pair: canopy 12 / 16 / 276,
    portal 26 / 16 / 262, doors 2 / 16 / 196; "s22s" under a canopy 12 / 48 / 482."""
    if not pane:
        w = w.out(-.01)                                         # so the glass that is there lies between panes and stiles
    m, up = mesh.close, K.Wall(w.a, w.b, tops=True)
    # from the wall out: the glass from afar and the panes .012, the light at night .018 (settle_lit), the stiles .024;
    # from afar the frame alone shows, its leaves lie behind the glass so that they never cover the light
    q = K.door_bank(m, w, u, plan, y, width, height, side, transom, mat=mat, glass=glass, metal=metal, opener=opener, o=.024)
    if far:
        K.door_bank(mesh.detail, w, u, plan, y, width, height, side, transom, mat=mat, glass=glass, handle=None, metal=metal, closed_by=False, pivots=False, o=.008, effort=0)
    if pane:
        # named as a door, so that hedges and gardens keep off it (tools/streets/frontage.mjs) and the robot knows it
        w.rect(mesh, "glass_door" if glass == "glass_dark" else glass, q.u0 + .02, q.u1 - .02, y, q.y1 - .02, .012)             # from afar; and what the night light lies on
    if kick:
        x = q.u0 + LEAF_JAMB
        for c in plan:
            for _ in range({"2": 2, "1": 1, "s": 0}[c]):
                K.kick_plate(m, w, x, x + width, y + .012, .2, .025, metal)
                x += width
            x += LEAF_JAMB + (side if c == "s" else 0)
    if ctx is not None and pane:
        K.glow(ctx, w, K.Rect(q.u0 + .1, q.u1 - .1, y + .1, q.y1 - .1), .03, lit, *hours)
    full = q
    if kind == "canopy":
        K.canopy(mesh, up, q.u0 - over, q.u1 + over, q.y1 + .14, depth, thick, shell or "trim_concrete", edge, lamps=lamps, rods=rods, ctx=ctx, small=m)
        reach = .28 if mat_out is None else mat_out
    elif kind == "portal":
        full = portal(mesh, ctx, w, q, shell or "kit_alum", head or q.y1 + .25, y, jamb, lintel, splay, front, back, infill, lamps)
        reach = front - .15 if mat_out is None else mat_out
    else:
        reach = .28 if mat_out is None else mat_out
    if reach > .15:                                             # the mat before the doors
        w.box(m, "kit_rubber", q.u0 + .1, q.u1 - .1, y - .02, y + .012, .14, reach, "flrt")
    return full


def portal(mesh, ctx, w, q, shell, head, y=0.0, jamb=.4, lintel=.4, splay=(0.0, 0.0), front=1.0, back=0.0, infill="kit_bronze", lamps=3):
    """The deep frame round the doors q (see entrance()). Its jambs may lean: the foot stands `splay` further in than the top."""
    up = K.Wall(w.a, w.b, tops=True)
    f, (sl, sr) = y - .1, splay
    a, z, top = q.u0 - .03, q.u1 + .03, head + lintel          # the clear opening at its foot
    out = [(a - jamb, f), (a, f), (a - sl, head), (z + sr, head), (z, f), (z + jamb, f), (z + sr + jamb, top), (a - sl - jamb, top)]
    up.slab(mesh, shell, out, back, front)
    for u0, u1, y0, y1 in ((a - sl, q.u0 + .02, y, head), (q.u1 - .02, z + sr, y, head), (q.u0, q.u1, q.y1 - .02, head)):
        w.rect(mesh, infill, u0, u1, y0, y1, .008)
    if lamps:
        K.lamp_grid(mesh.close, w, a, z, .15, front - .1, head - .004, lamps, ctx=ctx, r=.07)
    return K.Rect(a - sl - jamb, z + sr + jamb, y, top)


def can_lamps(mesh, ctx, w, spots, y, r=.12, h=.26, mat="kit_bronze", hours=(16.3, 30.5)):
    """Round lamps hanging under a lid at the height y: spots [(u, o)]. 38 triangles each on the close tier."""
    for u, o in spots:
        K.lathe(mesh.close, w, (u, y - h, o), [(r, 0), (r, h)], mat, sides=8, back=True, caps=False)
        K.downlight(mesh.close, w, u, o, y - h, r, rim=mat, ctx=ctx, on=hours[0], off=hours[1], effort=1)


def step_rail(mesh, ctx, w, u, run, h=.9, mat="kit_steel", stops=True):
    """A steel rail down a flight of steps, square to the wall at u. run: its foot points (y, o) from the landing to the
    pavement. stops: it stands inside the building's outline, where nothing else keeps the player from walking through."""
    path = [(u, y, o) for y, o in run]
    K.pipe_rail(mesh.close, w, path, h, rails=1, mat=mat, r=.021, every=9, effort=2)
    for y, o in run if stops else ():
        ring = [w.at(u + a, o + c) for a, c in ((-.05, -.05), (.05, -.05), (.05, .05), (-.05, .05))]
        ctx.record(G.oriented(ring, True), 0.0, y + h)
        w.box(mesh, mat, u - .014, u + .014, y - .05, y + h - .03, o - .014, o + .014, "flrb")     # inside the round post: what stops shows from afar


# ---- the glass of a ground floor --------------------------------------------------------------------

def lobby_front(mesh, ctx, w, bays, y0, y1, bars=(), gaps=(), mat="kit_bronze", width=.06, proud=.09, rim=.07, kerb=None, fittings=None,
                piers=(), pier_mat="kit_alum", lamps=None, far=True):
    """Metalwork before a sheet of glass that is there already: a frame round each bay, uprights and bars, so that it reads as
    a row of windows and doors.

    bays: [(u0, u1, lights)] from y0 to y1. bars: heights of level bars right across (the door head, a transom).
    gaps: Rects the bars stop at (what entrance() returned). mat, width, proud, rim: of the metal.
    kerb: (material, height, out) of a stone kerb under the glass. fittings: [y] rows of steel clamps where the panes meet
    beside the uprights, for a tall glass wall (mat=None: the clamps alone). piers: [(u, width, out)] flat columns before the glass, foot and cap in pier_mat.
    lamps: (count, out, height) of lamps under an overhang. far=False: nothing on the detail tier.
    A bay of three lights with one bar: detail 14, close 42. A pair of clamps 16, a pier 26."""
    m = mesh.close
    for u0, u1, n in bays:
        r = K.Rect(u0, u1, y0, y1)
        us = [u0 + (u1 - u0) * i / n for i in range(1, n)]
        ys = [y for y in bars if y0 + .2 < y < y1 - .2]
        if mat:
            K.frame(m, w, mat, r, r.grow(-rim), proud, returns="i")
            K.curtain_caps(m, w, us, ys, y0, y1, mat, u0, u1, width, proud, nose=True, gaps=gaps, effort=2)
            if far:
                K.frame(mesh.detail, w, mat, r, r.grow(-rim), proud - .02, returns="")
                K.curtain_caps(mesh.detail, w, us, ys, y0, y1, mat, u0, u1, width, proud - .02, gaps=gaps, effort=0)
        for y in fittings or ():
            for u in us:
                if not any(g.u0 < u < g.u1 and g.y0 < y < g.y1 for g in gaps):
                    for a in (u - width / 2 - .075, u + width / 2 + .015):
                        w.box(m, "kit_steel", a, a + .06, y - .2, y + .2, 0, proud + .03, "flrb")
        if kerb:
            for a, z in w.spans([(g.u0, g.u1) for g in gaps], u0, u1):
                w.box(mesh.detail if far else m, kerb[0], a, z, -.1, kerb[1], 0, kerb[2], "ftlr")
    for u, wide, out in piers:
        w.box(mesh, pier_mat, u - wide / 2, u + wide / 2, -.2, y1, 0, out, "flr")
        for a, z in ((0, .12), (y1 - .14, y1 - .04)):
            w.box(m, "kit_steel", u - wide / 2 - .02, u + wide / 2 + .02, a, z, 0, out + .02, "flrtb")
    if lamps:
        n, o, y = lamps
        for i in range(n):
            K.downlight(m, w, bays[0][0] + (bays[-1][1] - bays[0][0]) * (i + .5) / n, o, y, ctx=ctx)


# ---- walls without windows --------------------------------------------------------------------------

def _door(mesh, ctx, w, u, wide=.95, height=2.15, leaves=1, mat="kit_grey", frame=None, lamp=True, style="flush"):
    """A steel door with lever, closer, kick plate and a lamp over it."""
    r = K.door(mesh.close, w, u, 0, wide, height, leaves, style, mat, frame or mat, handle="lever", metal="kit_steel", kick=True, closed_by=True, far=mesh.detail)
    if lamp:
        _lamp(mesh, ctx, w, u, r.y1 + .4)


def _lamp(mesh, ctx, w, u, y=3.2, mat="kit_bronze", lit="lit_neutral", hours=(16.2, 30.6)):
    K.wall_pack(mesh.detail, w, u, y, mat, effort=0)
    K.wall_pack(mesh.close, w.out(.01), u, y, mat, effort=2)
    K.glow(ctx, w, K.Rect(u - .13, u + .13, y - .06, y + .08), .16, lit, *hours)


def _roller(mesh, ctx, w, u, wide=3.6, height=3.8, mat="kit_grey", trim="kit_steel", slat=.15, hood=0.0, guard=True):
    """A roller door, with two steel posts before it."""
    r = K.Rect(u - wide / 2, u + wide / 2, 0, height)
    K.overhead_door(mesh.detail, w.out(-.02), r, "slats", mat, trim, slat=slat, hood=hood, effort=0)
    K.overhead_door(mesh.close, w, r, "slats", mat, trim, slat=slat, hood=hood, effort=2)
    for s in (-1, 1) if guard else ():
        _bollard(mesh, ctx, w, u + s * (wide / 2 + .3))


def _bollard(mesh, ctx, w, u, o=.6, mat="kit_steel", h=1.0, r=.09):
    K.bollard(mesh, w.at(u, o), 0, h, r, mat, effort=0)


def _louvre(mesh, ctx, w, u, y0=2.4, wide=.8, high=.7, mat="kit_steel", pitch=.09, dark="kit_dark"):
    w.rect(mesh.detail, dark, u - wide / 2 + .02, u + wide / 2 - .02, y0 + .02, y0 + high - .02, .005)
    K.louvre(mesh.close, w, K.Rect(u - wide / 2, u + wide / 2, y0, y0 + high), mat, pitch, dark=dark, effort=2 if y0 < 5 else 1)


def _slit(mesh, ctx, w, u, y0=1.0, high=2.6, wide=.4, glass="glass_dark", mat="kit_bronze", lit=None, hours=(16.5, 22.5)):
    """A narrow window in a metal frame."""
    r = K.Rect(u - wide / 2, u + wide / 2, y0, y0 + high)
    w.rect(mesh, glass, r.u0, r.u1, r.y0, r.y1, .01)
    K.frame(mesh.detail, w, mat, r.grow(.05), r, .06, returns="")
    K.frame(mesh.close, w, mat, r.grow(.05), r, .07, returns="io")
    if lit:
        K.glow(ctx, w, r.grow(-.04), .02, lit, *hours)


def _pipe(mesh, ctx, w, u, top=9.0, mat="kit_steel", hopper=True, foot=0.0):
    w.box(mesh.detail, mat, u - .045, u + .045, max(foot, 5.0), top, .02, .085, "f")             # low down the close one is enough
    K.downspout(mesh.close, w, u, top, foot, mat, hopper=hopper, effort=2)


def _meters(mesh, ctx, w, u, n=2, top=3.2):
    for i in range(n):
        K.electric_meter(mesh.close, w, u + .34 * (i - (n - 1) / 2), 1.45, rise=top - 1.7 if i == 0 else 0, effort=2 if i == 0 else 1)


def _close(part, *fixed):
    return lambda mesh, ctx, w, u, *a, **k: part(mesh.close, w, u, *fixed, *a, **k)


def _beacon(mesh, ctx, w, u, y=3.0, mat="kit_signal_red"):
    """A warning lamp on a bracket, where cars come out."""
    w.box(mesh.close, "kit_plate", u - .06, u + .06, y - .12, y, 0, .2, "flrb")
    K.lathe(mesh.close, w, (u, y, .12), [(.085, 0), (.075, .14), (0, .19)], mat, sides=8, back=True)


def _hood(mesh, ctx, w, u, wide=4.0, y=3.6, high=.4, out=.35, mat="kit_alum"):
    """A plain metal box along the wall over one or more openings."""
    w.box(mesh.detail, mat, u - wide / 2, u + wide / 2, y, y + high, 0, out, "flrtb")


# what an item needs of the wall: half its width, from and to which height; and who draws it
ITEMS = {
    "door": (_door, lambda k: (k.get("wide", .95) * k.get("leaves", 1) / 2 + .12, 0, k.get("height", 2.15) + .65 * k.get("lamp", True))),
    "lamp": (_lamp, lambda k: (.17, k.get("y", 3.2) - .1, k.get("y", 3.2) + .17)),
    "roller": (_roller, lambda k: (k.get("wide", 3.6) / 2 + .05, 0, k.get("height", 3.8))),
    "bollard": (_bollard, lambda k: (0, 0, 0)),
    "louvre": (_louvre, lambda k: (k.get("wide", .8) / 2, k.get("y0", 2.4), k.get("y0", 2.4) + k.get("high", .7))),
    "slit": (_slit, lambda k: (k.get("wide", .4) / 2 + .05, k.get("y0", 1.0), k.get("y0", 1.0) + k.get("high", 2.6))),
    "pipe": (_pipe, lambda k: (.08, 0, k.get("top", 9.0))),
    "meters": (_meters, lambda k: (.17 * k.get("n", 2) + .03, 1.1, k.get("top", 3.2))),
    "gas": (_close(K.gas_meter), lambda k: (.3, 0, .95)),
    "fire": (_close(K.sprinkler_connection), lambda k: (.17, .6, .9)),
    "bell": (_close(K.alarm_bell, 3.3), lambda k: (.13, 3.15, 3.45)),
    "tap": (_close(K.hose_bib), lambda k: (.05, .4, .6)),
    "cabinet": (lambda mesh, ctx, w, u, wide=.7, **k: K.cabinet(mesh.close, w, u - wide / 2, u + wide / 2, .5, 1.7, **k), lambda k: (k.get("wide", .7) / 2, .5, 1.7)),
    "camera": (lambda mesh, ctx, w, u, y=3.6, **k: K.camera(mesh.close, w, u, y, **k), lambda k: (.12, k.get("y", 3.6) - .15, k.get("y", 3.6) + .1)),
    "beacon": (_beacon, lambda k: (.1, k.get("y", 3.0) - .1, k.get("y", 3.0) + .2)),
    "hood": (_hood, lambda k: (k.get("wide", 4.0) / 2, k.get("y", 3.6), k.get("y", 3.6) + k.get("high", .4))),
}


def bare_wall(mesh, ctx, w, items, gaps=(), base=0.0, base_mat="trim_concrete", bands=(), band_mat="kit_alum", coping=None, coping_mat="kit_alum"):
    """What hangs on a wall without windows. items: [(kind, u)] or [(kind, u, {options})]; the kinds are the keys of ITEMS,
    their options the arguments of the function named there. Two things in one place, or one off the end of the wall,
    stop the bake with a message. gaps: Rects of what is there already (doors, windows).
    base: height of a plain base course (0: none), left out at doors. bands: heights of level metal bands.
    coping: the height of a metal coping's foot, the wall's top.
    Triangles close / detail: door with its lamp 138 / 14, roller 146 / 18 (and 36 of posts on the main mesh), lamp 22 / 6, louvre
    38 / 2, slit 20 / 8, pipe 88 / 2, two meters 132, gas 130, fire 116, bell 90, tap 70, camera 76, cabinet 24, hood 0 / 10."""
    DRESSED.append((w.at(w.L / 2), w.n, w.L))
    taken = [(g.u0, g.u1, g.y0, g.y1, "gap") for g in gaps]
    for it in items:
        kind, u, k = it[0], it[1], it[2] if len(it) > 2 else {}
        draw, needs = ITEMS[kind]
        h, y0, y1 = needs(k)
        if u - h < -.01 or u + h > w.L + .01:
            raise ValueError(f"bare_wall: {kind} at {u:.2f} runs off the wall, 0 to {w.L:.2f}")
        for a, z, c, d, other in taken:
            if h and u - h < z - .001 and u + h > a + .001 and y0 < d - .001 and y1 > c + .001:
                raise ValueError(f"bare_wall: {kind} at {u:.2f} stands on the {other} at {(a + z) / 2:.2f}")
        taken.append((u - h, u + h, y0, y1, kind))
        draw(mesh, ctx, w, u, **k)
    low = [(a, z) for a, z, c, d, kind in taken if c < base and z > a and kind not in ("pipe", "gas")]
    for a, z in w.spans(low) if base else ():
        w.box(mesh.detail, base_mat, a, z, -.1, base, 0, .03, "ft")
    for y in bands:
        for a, z in w.spans([(a, z) for a, z, c, d, _ in taken if c < y + .15 and d > y and z > a]):
            w.box(mesh.detail, band_mat, a, z, y, y + .15, 0, .04, "fb")
    if coping is not None:
        K.coping(mesh.detail, w, coping, .3, .05, .1, coping_mat, effort=0)


def typical(b, w, top, gaps=(), door=True, every=12.0, tag=""):
    """Ordinary things for a wall nobody has a picture of, the same on every machine: a steel door with its lamp, a grille and
    the meters near it, a lamp every `every` metres, a rain pipe about every 18, a tap. An ESTIMATE, and the caller says so."""
    room, r, out = Room(w, gaps), K.rng(b, "typical" + tag), []
    flip = r.random() < .5
    at = lambda t: 1 - t if flip else t

    def put(kind, t, **k):
        h, y0, y1 = ITEMS[kind][1](k)
        u = room.take(2 * h + .02, y0, y1, at(t))
        if u is not None:
            out.append((kind, u, k))
    if door and w.L > 7:
        t = r.uniform(.24, .38)
        put("door", t)
        put("louvre", t + 1.7 / w.L, wide=r.choice((.7, .9, 1.2)))
        put("meters", t - 1.6 / w.L, n=r.choice((1, 2, 3)))
    n = max(1, round(w.L / 18))
    for i in range(n + 1):
        put("pipe", i / n, top=top, hopper=i % 2 == 0)
    n = max(1, round(w.L / every))
    for i in range(n):
        put("lamp", (i + .5) / n, y=3.4)
    put("tap", r.uniform(.55, .8))
    return out
