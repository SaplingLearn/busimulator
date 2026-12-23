"""The generic brick blocks and nine buildings no other area owns.

Two halves:

    dress()      finishes a building the generic code made: windows, entrance, base, string courses,
                 cornice, services. The plain brick blocks and the boathouse on the river use it, and any
                 other module may call it for an untyped building of its own (never for one that another
                 module lists).
    OWN          four houses the generic code cannot draw, and the shops round a corner. build_volume()
                 hands them over: OWN[key](mesh, v, ctx, exclude, rng) builds walls, roof and doors and
                 returns the top. The published texts say what they are, and nothing says how
                 their parts are arranged: the plan is the mapped outline, the arrangement is not surveyed.
"""
import math
import random
import struct

from . import kit as K

G = None

PLAIN = {
    "gw_board": (74, 56, 44),               # half-timber boards, bargeboards
    "gw_beam_paint": (98, 72, 52),          # stained posts and beams
    "gw_trim_paint": (222, 214, 196),       # cream painted joinery
    "gw_soffit_paint": (196, 188, 172),
    "gw_puddingstone": (172, 163, 146),     # dressed stone of the cottage: sills, lintels, steps (a shade paler than its walls)
    "gw_gravel": (150, 144, 132),
}

CC, STONE, KOCH, SHOPS = "way/29793571", "way/29635363", "way/29820161", "relation/9685954"
BOATS, ARUNDEL, YARD, VEDANTA, TERRACE = "way/29786804", "way/29584368", "way/212272574", "relation/65059", "relation/9679571"

BUILDINGS = {CC, STONE, KOCH, SHOPS, BOATS, ARUNDEL, YARD, VEDANTA, TERRACE}


def tone(kind, rgb):
    """A flat colour whose surface is one of the game's kinds (stucco, clapboard, rockface, wood ...)."""
    return G.plain_material("%s_%02x%02x%02x" % (kind, *rgb), rgb)


GREEN_SLATE = (86, 116, 98)                              # the roofs the map calls green: its shade is not surveyed


def skirt(m, walls, gaps, profile, mat, y=0.0):
    """A course round the foot of `walls`, mitred at every angle and closed where it stops at a door. gaps: the
    stretches (from, to) left out, by the wall's place in the list."""
    pieces = [w.part(u0, u1) for i, w in enumerate(walls) for u0, u1 in w.spans(gaps.get(i, []))]
    for line, closed in K.runs(pieces):
        K.sweep(m, line, profile, mat, y, closed=closed)


def behind(m, w, mat, pts, o=0.0):
    """The back of a board that hangs clear of the wall w: Wall.slab() draws its face and its edges only, and seen
    along an eave or from inside a porch it would be a hollow outline. pts: the outline; o: how far out its back is."""
    K.Wall(w.b, w.a).out(-o).shape(m, mat, K._ccw([(w.L - u, y) for u, y in pts]))


# ---- where things fit ----------------------------------------------------------------------------

class Room:
    """What is free on one wall: the windows and doors that are there, and what has been put up since."""

    def __init__(self, w, rects):
        self.w, self.rects = w, [r.painted if r.fx else r for r in rects]

    def free(self, y0, y1, margin=.12, ends=.3):
        return self.w.spans([(r.u0 - margin, r.u1 + margin) for r in self.rects if r.y0 < y1 + .05 and r.y1 > y0 - .05], ends, self.w.L - ends, .02)

    def take(self, width, y0, y1, at=.5, margin=.12, ends=.35):
        """A place `width` wide, free from y0 to y1, nearest to the fraction `at` of the wall: its middle, or
        None when there is none. It counts as taken from then on."""
        best = None
        for a, b in self.free(y0, y1, margin, ends):
            if b - a >= width:
                u = min(max(at * self.w.L, a + width / 2), b - width / 2)
                if best is None or abs(u - at * self.w.L) < abs(best - at * self.w.L):
                    best = u
        if best is not None:
            self.rects.append(K.Rect(best - width / 2, best + width / 2, y0, y1))
        return best

    def block(self, u0, u1, y0, y1):
        self.rects.append(K.Rect(u0, u1, y0, y1))


def services(m, ctx, b, room, items, tag="", eave=None, pipe="kit_steel", over=()):
    """What hangs on the side and the back of a building, each thing where the wall is free. items: a list
    of "pipe", "pipe2" (at the other end), "meter", "gas", "tap", "louvre", "dryer", "dryers" (one on
    every floor above the ground), "hood", "camera", "conduit", "pack" (a flood light over a door or a yard)."""
    w, r = room.w, K.rng(b, "services" + tag)
    left = r.random() < .5
    for it in items:
        if it in ("pipe", "pipe2"):
            at = .02 if left == (it == "pipe") else .98
            u = room.take(.2, 0.0, eave, at, .1, .22)
            if u is not None:
                rain_pipe(m, w, u, eave, over, it == "pipe", pipe)
        elif it == "meter":
            top = over[1][0] - .1 if len(over) > 1 else 3.3        # its pipe goes up to the next moulding and into the wall
            u = room.take(.5, 1.0, top, .16 if left else .84)
            if u is not None:
                K.electric_meter(m, w, u, 1.45, rise=top - 1.75)
                K.tube(m, w, [(u, top - .1, .05), (u, top - .03, .05), (u, top + .03, .03), (u, top + .04, .0)], K.round_section(.03, 6), "kit_grey", caps=False)
                w.box(m, "kit_plate", u + .17, u + .27, 1.5, 1.6, 0, .012)
        elif it == "gas":
            u = room.take(.75, .0, 1.05, .3 if left else .7)
            if u is not None:
                K.gas_meter(m, w, u, 0.0)
        elif it == "tap":
            u = room.take(.24, .85, 1.1, r.uniform(.35, .65))
            if u is not None:
                K.hose_bib(m, w, u, .95)
        elif it == "louvre":
            u = room.take(.56, 2.4, 2.95, r.uniform(.2, .8))
            if u is not None:
                K.louvre(m, w, K.Rect(u - .25, u + .25, 2.45, 2.88), pitch=.06, depth=.03)
        elif it in ("dryer", "dryers"):
            for y in ([1.9] if it == "dryer" else [y for y in (5.2, 8.6) if eave and y < eave - 1.2]):
                u = room.take(.24, y - .12, y + .12, r.uniform(.1, .9))
                if u is not None:
                    K.dryer_vent(m, w, u, y, K.pick(b, f"dryer{y}{tag}", "kit_white", "kit_grey"))
        elif it == "hood":
            u = room.take(.5, 2.5, 3.0, .75 if left else .25)
            if u is not None:
                K.vent_hood(m, w, u, 2.55, .42, .34, .2)
        elif it == "camera":
            u = room.take(.3, 3.3, 3.7, .05 if left else .95, .1, .4)
            if u is not None:
                K.camera(m, w, u, 3.5, to=1 if left else -1)
        elif it == "pack":
            u = room.take(.4, 3.0, 3.5, .5)
            if u is not None:
                K.wall_pack(m, w, u, 3.2)
                K.glow(ctx, w, K.Rect(u - .1, u + .1, 3.1, 3.2), o=.14, mat="lit_cool", on=17.0, off=30.8)
        elif it == "conduit":
            u = room.take(.2, .7, 3.0, .6 if left else .4)
            if u is not None:
                K.conduit(m, w, [(u, .8), (u, 2.95)], box_at_end=True)


def rain_pipe(m, w, u, top, over=(), hopper=False, mat="kit_steel"):
    """A downspout that jogs out over the base course into a cast-iron pipe standing in the ground before it.
    over: as for K.downspout, the base course first."""
    base, out = (over[0][1], over[0][2]) if over else (0.0, .02)
    y, o = max(base + .16, .95), .0575
    z = max(out + .075, .085)
    K.downspout(m, w, u, top, foot=y + .33, shoe=False, over=over[1:], hopper=hopper, mat=mat, effort=2)
    K.tube(m, w, [(u, y + .285, o), (u, y + .13, z), (u, y - .03, z)], K.flat_section(.1, .075), mat, caps=False)
    K.lathe(m, w, (u, -.05, z), [(.055, 0), (.055, y - .05), (.078, y - .05), (.078, y + .05), (.045, y + .05)], "kit_iron", sides=8, back=True)
    if y > .4:
        w.box(m, "kit_iron", u - .1, u + .1, y - .22, y - .18, 0, z + .062, "flrtb")


def lamp(m, ctx, w, u, y, mat="kit_black", **kw):
    """A lantern on the wall that is lit at night."""
    K.lantern(m, w, u, y, mat=mat, **kw)
    K.glow(ctx, w, K.Rect(u - .055, u + .055, y - .1, y + .1), o=.27)


# ---- finishing what the generic code built ---------------------------------------------------------

def facing(faces, d):
    """The face a street door (an entry of v.door_at) stands on, and its middle along it."""
    for f in faces:
        u0, _, _, _, o0, _ = K.on(f.w, [(d["c"][0], 0.0, -d["c"][1])])
        if 0 < u0 < f.w.L and abs(o0) < .4 and d["n"][0] * f.w.n[0] + d["n"][1] * f.w.n[1] > .98:
            return f, u0
    return None, 0.0


def dress(mesh, b, ctx, vols, top, door="house", base=True, blocks=True, head=None, side=("pipe", "meter", "tap", "louvre", "dryers"),
          rear=("pipe", "pipe2", "gas", "conduit", "dryers"), street=("pipe",), number=True, rich=False, step=0.0, back=False):
    """Finish a building of the generic code from the ground to the cornice, each its own way by its id.

    door: "house" (a panelled leaf in a stone surround), "pair" (two leaves), "service" (a steel leaf), None
    (leave the door alone). base: a moulded water table and string courses in place of the plain slabs.
    blocks: brackets under the cornice of the street fronts. head: the lintels of the ground storey,
    None picks one. street, side, rear: services() for the street front and the walls beside and behind it.
    rich: full windows on the upper storeys as well. step: the height of one stone step before the
    door. back: a steel door in the wall opposite the front. The detail tier never grows: check_closeup.py says so."""
    m, far, v = mesh.close, mesh.detail, vols[0]
    faces = K.street_faces(K.painted(mesh, ctx), ctx, b)
    if not faces:
        return None
    ys = faces[0].ys
    d = next(iter(getattr(v, "door_at", None) or ()), None)
    front, door_u = facing(faces, d) if d else (None, 0.0)
    if front is not None:
        faces.remove(front)
        faces.insert(0, front)
    first = faces[0]
    r = K.rng(b, "dress")
    stone = "trim_stone"
    K.clear_windows(mesh, ctx, faces)
    if base:
        K.clear_bands(mesh, ctx, faces, -1, ys[1] + .3)
    if door and front is not None:
        K.clear_box(mesh, ctx, front.w, K.Rect(door_u - 1.6, door_u + 1.6, -.3, 3.7), tiers=("detail",))
        K.clear_box(mesh, ctx, front.w, K.Rect(door_u - 1.6, door_u + 1.6, .6, 3.7), tiers=("main",))
        K.clear_box(mesh, ctx, front.w, K.Rect(door_u - 1.6, door_u + 1.6, -.3, .6), tiers=("main",))
        K.take(mesh, ctx, lambda mat, pts: mat == "blk_leaf" and K.on(front.w, pts)[5] < .1, "main")

    # windows
    kinds = head or K.pick(b, "head", "splayed", "key", "flat")
    split = K.pick(b, "sash", (2, 1), (2, 2), ((2, 2), (2, 1)))
    for f in faces:
        for s in f.storeys:
            for q in s.windows:
                e = 2 if s.k == 0 or (rich or f is first) and s.k <= 2 else 1
                copy = far if f is first or s.k == 0 else None
                if s.k == 0:
                    K.window(m, f.w, q, "casement", head_kind=kinds, head_h=.3, head_d=.09, sill_d=.11, effort=e, far=copy)
                    beads(m, f.w, q)
                else:
                    shut = r.random()
                    K.window(m, f.w, q, "hung", lights=split, sill_d=.1, head_d=.08,
                             head_kind="flat" if s.k > 1 or kinds == "flat" else "splayed", head_h=.24, effort=e, far=copy,
                             up=.12 if shut < .1 and s.k == 1 else 0.0)
    gap, gaps = None, {}
    if door and front is not None:
        gap = gaps[id(front)] = entrance(mesh, b, ctx, front, door_u, door, number, step)
    if back and len(faces) > 1:
        f = min(faces, key=lambda f: f.w.n[0] * first.w.n[0] + f.w.n[1] * first.w.n[1])
        got = back_door(mesh, b, ctx, f)
        if got:
            gaps[id(f)] = got
    if base:
        # the low plinth some fronts bring with them stands further out than this base: it goes
        K.take(mesh, ctx, lambda mat, pts: mat == "blk_granite" and max(q[1] for q in pts) < .39)
        foot = [(.07, -.2), (.07, .6), (.1, .63), (.1, .68), (0, .76)]
        skirt(far, [f.w for f in faces], {i: [gaps[id(f)]] for i, f in enumerate(faces) if id(f) in gaps}, foot, "blk_granite")
    roof = K.roofline(v)
    if roof:
        def band(mat, pts):
            if mat == roof["trim"] and min(p[1] for p in pts) > roof["soffit"] - .21 and max(p[1] for p in pts) < roof["soffit"] + .01:
                at = [K.on(f.w, pts) for f in faces]
                return any(-.05 < q[0] and q[1] < f.w.L + .05 and q[4] > -.01 and .17 < q[5] < .19 for f, q in zip(faces, at))
        K.take(mesh, ctx, band, "main")
    for line, closed in K.runs(faces):
        if base:
            K.sweep(m if door == "service" else far, line, K.string_profile(.24, .1, 1), stone, ys[1] - .12, closed=closed, ends=False)
            if len(ys) > 3:
                K.sweep(m, line, K.string_profile(.12, .06, 1), stone, ys[-2] - .06, closed=closed, ends=False)
        if roof:
            frieze(mesh, line, closed, roof)
            crown(m, line, closed, roof, blocks)
    # services: the best street front stays clean but for its rain pipe
    eave = (roof["soffit"] if roof else ys[-1]) - .62
    rooms = {}
    over = [(-.2, .76, .1), (ys[1] - .12, ys[1] + .12, .1)] + ([(ys[-2] - .06, ys[-2] + .06, .06)] if len(ys) > 3 else [])
    for i, f in enumerate(faces):
        room = rooms[id(f)] = Room(f.w, [q for _, q in f.windows()] + [q for s in f.storeys for q in s.hidden if f is not front])
        if id(f) in gaps:
            a, c = gaps[id(f)]
            room.block(a - .5, c + .5, -.2, 4.2) if f is front else room.block(a - .2, c + .2, -.2, 3.3)
        kit = street if i == 0 else side if i % 2 else rear
        if f.w.L > 3.0:
            services(m, ctx, b, room, kit, str(i), eave, over=over, pipe=K.pick(b, "pipe", "kit_steel", "kit_lead", "kit_bronze"))
    return {"faces": faces, "front": front, "u": door_u, "gap": gap, "rooms": rooms, "roof": roof, "ys": ys}


def back_door(mesh, b, ctx, f):
    """A steel service door between two windows of the wall f: frame, vision panel or louvre, closer, a slab before
    it, a rain cap and a flood light. Returns the span it takes, None when no pier is wide enough."""
    m, w = mesh.close, f.w
    fit = K.fit_door(f.storeys[0], w.L * (.3 if K.rng(b, "back").random() < .5 else .7), .95, case=.08)
    if not fit:
        return None
    u = fit["u"]
    q = K.door(m, w, u, .1, fit["width"], style=K.pick(b, "back", "vision", "flush", "louvred"), mat=K.pick(b, "backdoor", "kit_grey", "kit_bronze", "kit_green"), frame_mat="kit_grey", handle="lever",
               metal="kit_steel", kick=True, closed_by=True, far=mesh.detail)
    w.box(mesh, "trim_concrete", u - .7, u + .7, -.2, .1, 0, .95, "flrt")
    K.flashing(m, w.part(q.u0 - .08, q.u1 + .08), q.y1 + .02, .06, "kit_steel")
    K.wall_pack(m, w, u, q.y1 + .5)
    K.glow(ctx, w, K.Rect(u - .1, u + .1, q.y1 + .4, q.y1 + .5), o=.14, mat="lit_cool", on=17.0, off=30.8)
    return q.u0 - .02, q.u1 + .02


def crown(m, line, closed, roof, blocks=True, pitch=.62):
    """The mouldings of a plain box cornice (K.roofline): an ogee under it, blocks below its soffit and a
    cyma along its top."""
    K.sweep(m, line, K.ogee(.16, .15), roof["trim"], roof["soffit"] - .36, closed=closed)
    if blocks:
        K.modillions(m, line, roof["soffit"], roof["trim"], pitch=pitch, d=.17, h=.12, out=.18, effort=1)
    K.sweep(m, line, K.stack(K.step(.02), K.step(0, .05), K.cyma(.2, .13, 2), K.step(0, .06), K.step(-.15)), roof["trim"], roof["top"] - .31,
            out=roof["lip"], closed=closed, ends=False)


def frieze(mesh, line, closed, roof):
    """The flat band under a box cornice, mitred at the corners. The generic code's own pieces stop square there and
    leave a slit at every angle: take them away first."""
    K.sweep(mesh, line, [(0, -.2), (.18, -.2), (.18, 0)], roof["trim"], roof["soffit"], closed=closed)


def parapet(m, line, roof, brick):
    """What stands under a plain stone coping (K.roofline with a small lip) along a front and round its bow: a bed
    moulding, two courses of brick a little proud, a row of headers below them, and the joints of the coping."""
    y, t = roof["soffit"], roof["trim"]
    K.sweep(m, line, K.ogee(.14, roof["lip"] - .015), t, y - .14)
    K.sweep(m, line, [(0, 0), (.028, 0), (.028, .136), (0, .136)], brick, y - .276)
    for w, u in K.spaced(line, .203, .08):
        w.box(m, brick, u - .048, u + .048, y - .344, y - .276, 0, .026, "flrb")
    for w, u in K.spaced(line, 1.1, .3, roof["lip"]):
        w.rect(m, "kit_mortar", u - .003, u + .003, y + .002, roof["top"] - .002, .003)


def entrance(mesh, b, ctx, front, u, kind, number, step=0.0):
    """The street door of a generic building, its surround, lamp and hardware. Returns the span (from, to)
    that it takes at the foot of the wall."""
    m, far, w = mesh.close, mesh.detail, front.w
    low = [q.painted for q in front.storeys[0].windows]
    left = max([q.u1 for q in low if q.u1 < u] + [0.0])
    right = min([q.u0 for q in low if q.u0 > u] + [w.L])
    room = min(u - left, right - u) * 2                                  # clear wall between the two windows
    if kind == "service":
        q = K.door(m, w, u, .02, style="flush", mat=K.pick(b, "door", "kit_grey", "kit_green", "kit_bronze"), frame_mat="kit_grey", handle="lever",
                   metal="kit_steel", kick=True, closed_by=True, far=far)
        w.rect(mesh, K.pick(b, "door", "kit_grey", "kit_green", "kit_bronze"), q.u0 + .03, q.u1 - .03, .02, q.y1 - .03, .008)
        K.flashing(m, w.part(q.u0 - .08, q.u1 + .08), q.y1 + .02, .06, "kit_steel")
        K.wall_pack(m, w, u, q.y1 + .5)
        K.glow(ctx, w, K.Rect(u - .1, u + .1, q.y1 + .4, q.y1 + .5), o=.14, mat="lit_cool", on=17.0, off=30.8)
        return q.u0, q.u1
    leaf = K.pick(b, "door", "kit_black", "kit_door_blue", "kit_green", "kit_door_red", "kit_oak")
    pair = kind == "pair" and room > 2.5
    case = .14 if room < 1.75 else .18
    shape = K.pick(b, "case", "hood", "pilasters", "architrave") if room > 1.9 else "hood"
    if step:
        half = 1.45 if pair else 1.05
        w.box(mesh, "blk_granite", u - half, u + half, -.2, step, 0, .62, "flrt")
        K.nosings(m, w, u - half, u + half, [(.62, step)])
    style, y = K.pick(b, "leaf", "panel4", "panel6", "half9"), .03 + step
    q = glass_door(mesh, ctx, w, u, y, .76 if pair else .92, leaves=2 if pair else 1, style=style, mat=leaf, transom=.42, bars=None, slot=True, hinged=True, kick=True, behind="lobby")
    top = K.door_case(m, w, q, shape, "trim_stone", width=case, far=far)
    text = b.tags.get("addr:housenumber", "")
    if number and text.isdigit():
        K.numerals(m, w.out(.028), u, q.y1 - .28, text, h=.13, mat="kit_brass", o=.012)
    if pair or room > 2.3:
        for s in (-1, 1):
            at = u + s * ((q.u1 - q.u0) / 2 + case + .2)
            lamp(m, ctx, w, at, 2.15)
    else:
        lamp(m, ctx, w, u, top + .42)
    K.intercom(m, w.out(.017), q.u1 + case + .14 if room > 1.9 else q.u1 + case / 2, 1.42, buttons=(1, 3) if room < 2.3 else (2, 3), mat="kit_brass" if pair else "kit_alum")
    return q.u0 - case, q.u1 + case


def beads(m, w, r, mat="kit_white", d=.024):
    """The cover strip over the joint where two casements of a window meet."""
    for f in r.lites[0]:
        u = r.u0 + r.w * f
        w.box(m, mat, u - .013, u + .013, r.opening.y0 + .01, r.opening.y1 - .03, d - .002, d + .012, "flrt")


class Clear:
    """A tier for a door whose glass is left out, so that the pane() behind it shows through: draw the door on
    it with glass="gw_clear"."""

    def __init__(self, m):
        self._m = m

    def __getattr__(self, name):
        return getattr(self._m, name)

    def face(self, mat, *a, **k):
        if mat != "gw_clear":
            self._m.face(mat, *a, **k)


def pane(mesh, w, u0, u1, y0, y1, kind="two", top=None, of=None):
    """Glass with a room behind it in u0..u1, y0..y1 of a Wall: returns its Rect as K.painted() would give
    it. top: (height at the left, at the right) for a pane that ends under a slope. of: the Rect of the wider
    window it is a piece of: all the panes of a shop front or of a bank of windows look into one room."""
    name, i = PANES[kind]
    band = getattr(G, name)
    x0, p0, x1, p1, fw, across, up = K._band_rects(band)[i]
    f = 0.0 if kind == "shop" else fw
    o = of or K.Rect(u0, u1, y0, y1)
    # as much of the painted frame as a sash can cover
    fx = min(o.w * f / (x1 - x0 + 2 * f), .07)
    fy = min(o.h * f / (p1 - p0 + 2 * f), .07)
    kx, ky = (x1 - x0) / (o.w - 2 * fx), (p1 - p0) / (o.h - 2 * fy)
    U = lambda u: (x0 + (u - o.u0 - fx) * kx) / G.TEX_W
    V = lambda y: (band + (p1 - (y - o.y0 - fy) * ky) / G.BAND_H) / G.NBANDS
    if top is None:
        mesh.wall("facade_0", w.at(u0), w.at(u1), y0, y1, (U(u0), U(u1), V(y0), V(y1)))
    else:
        q = [(u0, y0), (u1, y0), (u1, top[1]), (u0, top[0])]
        mesh.face("facade_0", [w.P(*p) for p in q], [(U(u), V(max(min(y, y1), y0))) for u, y in q])
    return K.Rect(u0 + fx, u1 - fx, y0 + fy, y1 - fy, fx, fy, band, 0, (across, up))


def _f32(x):
    return struct.unpack("f", struct.pack("f", x))[0]


def room_numbers(room, kind, key):
    """The four numbers the glass shader gives a room, which say what is in it (glassHash() in src/building-glass.js)."""
    frac = lambda x: _f32(x - math.floor(x))
    p = (room, _f32(3.7 + kind), key, room)
    q = [frac(_f32(a * b)) for a, b in zip(p, (.1031, .1030, .0973, .1099))]
    d = _f32(sum(a * (b + 33.33) for a, b in zip(q, (q[3], q[2], q[0], q[1]))))
    x, y, z, w = (_f32(a + d) for a in q)
    return [frac(_f32(_f32(a + b) * c)) for a, b, c in zip((x, x, y, z), (y, z, z, w), (z, y, w, x))]


def round_room(key, walls, start, end, y0, y1, sort=0):
    """One shop behind the glass of a front that turns a corner in short pieces. The game furnishes a room by its
    number along the wall and by the place where that wall begins, so each piece of the curve would show a shop of its
    own. Here every piece looks into a room of the same number, on a wall that begins the same way along: a room so many
    rooms away that a pane a few hundredths wider makes up for the turn. walls: the pieces in turn; start, end: the
    glass, in metres along them; sort: 0 goods on shelves, 1 a cafe, 2 things on rails. -> the `of` of pane() for every
    piece, or None where the front turns too far."""
    x0, p0, x1, p1, *_ = K._band_rects(G.B_SHOP)[0]
    h = 2166136261
    for c in key:
        h = (h ^ ord(c)) * 16777619 & 0xffffffff
    seed = (h ^ h >> 13) % 127 * 2 + 1                                       # indexFootprints() in src/building-surface.js
    foot = y0 + (p1 - G.BAND_H) * (y1 - y0) / (p1 - p0)                       # the floor of the painted storey
    storey = 131 * math.floor(foot + .37) + 7 * seed                         # glassKey() in src/building-glass.js
    wide, edge = (end - start) * G.TEX_W / (x1 - x0), x0 / G.TEX_W             # a bay of the band, and the frame before its glass
    along, zero = 0.0, []
    for w in walls:
        zero.append(w.a[0] * w.eu[0] + w.a[1] * w.eu[1] + start - along)
        along += w.L
    for n in sorted(range(-60, 61), key=abs):
        far = 2 * n + edge
        lo, hi = max(z - max(far * wide, far * wide * 1.06) for z in zero), min(z - min(far * wide, far * wide * 1.06) for z in zero)
        for k in range(math.ceil(lo * .7 - .19), math.floor(hi * .7 - .19) + 1):
            r = room_numbers(n, 2, k + storey)
            a, b = r[2] * 31.1 % 1, r[0] * 17.3 % 1
            if (0 if r[3] < .45 else 1 if r[3] < .8 else 2) != sort or r[1] > .5:
                continue
            if 2 * wide * (.15 + .5 * b if sort == 1 else .12 + .35 * a) < end - start + 1.5:      # a table or a stand would step at every turn
                continue
            bays = [(z - (k + .19) / .7) / far for z in zero]
            out, along = [], 0.0
            for w, bay in zip(walls, bays):
                u = start - along - 2 * n * bay
                out.append(K.Rect(u, u + bay * (x1 - x0) / G.TEX_W, y0, y1))
                along += w.L
            return out
    return None


def part(r, u0, u1):
    """The piece u0..u1 of a pane() as a pane of its own, for the frames and bars before it."""
    return K.Rect(u0 + r.fx, u1 - r.fx, r.y0, r.y1, r.fx, r.fy, r.band, 0, r.lites)


def lights_up(w, r, mat):
    """Whether the game lights the pane r at night: it keeps about half of all lit windows, more of the neutral
    ones, by a hash of their place (seedOf() in src/citylights-windows.js). A front hall ought to be among them."""
    mul = lambda a, b: a * b & 0xffffffff
    half = lambda v, k=2: math.floor(round(v, 3) * k + .5)
    x, h, z = w.P(r.u, (r.y0 + r.y1) / 2, .026)
    s = mul(half(x), 73856093) ^ mul(half(z), 19349663) ^ mul(half(h), 83492791) ^ mul(half(r.w, 4), 2246822519)
    h = mul(s ^ 0x9e3779b9, 374761393) ^ mul(91 + 0x632be5ab, 668265263) ^ 2246822519
    h = mul(h ^ h >> 13, 1274126177)
    h = mul(h ^ h >> 15, 2654435761)
    return (h ^ h >> 16) / 4294967296 < (.68 if mat == "lit_neutral" else .54)


def hall(mesh, ctx, w, r, foot, kind, mat, on, off):
    """The hall behind a glazed door, seen through all of its lights at once: a piece out of the middle of a
    painted window, at true size over the floor at `foot`, so that neither its frame nor its reveal shows.
    kind: "lobby" or "sheet" (a room of a house). Behind the leaf it reaches further down, as far as it must for
    the game to light it."""
    name, i = PANES[kind]
    band = getattr(G, name)
    x0, p0, x1, p1, *_ = K._band_rects(band)[i]
    low = [(K.Rect(r.u0 - a, r.u1 + c, r.y0 - k * .1, r.y1), mat) for mat in (mat, "lit_neutral") for k in range(1 + int((r.y0 - foot - .05) / .1))
           for a, c in ((0, 0), (.025, 0), (0, .025), (.025, .025))]
    r, mat = next((q for q in low if lights_up(w, *q)), (r, mat))
    wide = max(2.9, (r.w + .1) * G.TEX_W / (x1 - x0))                      # one repeat of the band, along the wall
    tall = max(2.6, (r.y1 - foot + .03) / (1 - p0 / G.BAND_H))             # and its storey
    U = lambda u: ((x0 + x1) / 2 + (u - r.u) * G.TEX_W / wide) / G.TEX_W
    V = lambda y: (band + 1 - (y - foot) / tall) / G.NBANDS
    x = w.out(.02)
    mesh.wall("facade_0", x.at(r.u0), x.at(r.u1), r.y0, r.y1, (U(r.u0), U(r.u1), V(r.y0), V(r.y1)))
    K.glow(ctx, w, r, o=-.003, mat=mat, on=on, off=off)                    # settle_lit() brings it out to the glass, not to the leaf


def glass_door(mesh, ctx, w, u, y, width, height=2.13, leaves=1, style="half9", mat="kit_oak", frame_mat="kit_white", transom=0.0, side=0.0, jamb=.055,
               behind="sheet", on=16.6, off=24.5, lit="lit_warm", **kw):
    """K.door() with the hall seen through its glass: one pane behind the whole door, lit in the evening, the
    close door without glass in front of it, and for the distance a plain leaf (main mesh) and frame with
    the same openings. The generic code hides painted windows under a sheet 16 mm out: all of it is before that.
    behind: what hall() shows there, "sheet" or "lobby"; None: the wall there is glass already."""
    q = K.door(Clear(mesh.close), w, u, y, width=width, height=height, leaves=leaves, style=style, mat=mat, frame_mat=frame_mat, glass="gw_clear", transom=transom,
               side=side, jamb=jamb, **kw)
    W = width * leaves + (.006 if leaves > 1 else 0)
    u0, u1, y1 = u - W / 2, u + W / 2, y + height
    lights, panes = [], []
    if transom:
        lights.append(K.Rect(u0, u1, y1 + jamb, y1 + jamb + transom))
    if side:
        foot = y + (.2 if style in ("alum", "entrance", "glazed", "french", "frameless") else .72)
        lights += [K.Rect(a, a + side, foot, q.y1 - jamb) for a in (u0 - jamb - side, u1 + jamb)]
    stile, rows = K.LEAVES[style] if isinstance(style, str) else style
    s = (height - .015) / 2.13
    for a, b, _, what in rows:
        if what in ("glass", "vision"):
            for k in range(leaves):
                x0 = u0 + k * (width + .006) + .003
                x1 = x0 + width - .006
                in_ = stile if what == "glass" else (x1 - x0) / 2 - .12
                panes.append(K.Rect(x0 + in_, x1 - in_, y + .012 + a * s, y + .012 + b * s))
    if behind:
        seen = lights + panes
        r = K.Rect(min(p.u0 for p in seen) - .04, max(p.u1 for p in seen) + .04, min(p.y0 for p in seen) - .04, max(p.y1 for p in seen) + .04)  # behind leaf and jambs, for the view from the side
        hall(mesh, ctx, w, r, y, behind, lit, on, off)
    sheet(mesh, mat, w.out(.034 if behind else .014).part(u0 - .03, u1 + .03), y, y1 + .03, [K.Rect(p.u0 - u0 + .03, p.u1 - u0 + .03, p.y0, p.y1) for p in panes])
    sheet(mesh.detail, frame_mat, w.out(.056).part(q.u0, q.u1), y, q.y1, [K.Rect(p.u0 - q.u0, p.u1 - q.u0, p.y0, p.y1) for p in lights + [K.Rect(u0, u1, y - .01, y1)]])
    return q


# ---- houses drawn from the ground up ---------------------------------------------------------------
# What the atlas can paint in an opening: (band, which of its windows). The window is a piece of that
# band on a quad of its own; the wall round it is plain, in whatever material the house is made of.
PANES = {
    "two": ("B_BRICK", 0),              # two lights wide, two high, white bars
    "three": ("B_HARIRI", 0),           # three wide, two high, white bars
    "one": ("B_PHOTONICS", 1),          # one over one, narrow
    "many": ("B_ORD_UPPER", 0),         # six wide, three high, dark bars
    "sheet": ("B_WEST_1", 0),           # a single pane
    "shop": ("B_SHOP", 0),              # a shop's plate glass, no frame painted
    "lobby": ("B_LOBBY", 1),            # a lobby's, with a desk and lamps behind it
}


def sheet(m, mat, w, y0, y1, holes=(), top=None):
    """The wall w from y0 to y1 in a plain material, with its openings left out. top: a function u ->
    height for a wall that ends under a roof (give the places where it bends in top.at)."""
    at = {0.0, w.L} | {u for h in holes for u in (h.u0, h.u1)} | set(getattr(top, "at", ()))
    us, cols = sorted(u for u in at if -1e-6 <= u <= w.L + 1e-6), []
    for a, b in zip(us, us[1:]):
        if b - a < 1e-4:
            continue
        s, spans = y0, []
        for h in sorted((h for h in holes if h.u0 < (a + b) / 2 < h.u1), key=lambda h: h.y0):
            if min(h.y0, y1) - s > 1e-4:
                spans.append((s, min(h.y0, y1)))
            s = max(s, h.y1)
        if y1 - s > 1e-4:
            spans.append((s, y1))
        if cols and cols[-1][2] == spans and top is None:
            cols[-1][1] = b
        else:
            cols.append([a, b, spans])
    for a, b, spans in cols:
        for s, t in spans:
            if top is None or t < y1 - 1e-6:
                m.wall(mat, w.at(a), w.at(b), s, t)
                continue
            ha, hb = top(a), top(b)
            pts = [(a, s), (b, s)] + ([(b, hb)] if hb > s + .004 else []) + ([(a, ha)] if ha > s + .004 else [])
            if len(pts) > 2:
                m.face(mat, [w.P(u, y) for u, y in pts])


class House:
    """The walls, windows and roofs of a building this module draws by itself."""

    def __init__(self, mesh, v, ctx, exclude, ys):
        self.mesh, self.v, self.ctx, self.ys = mesh, v, ctx, ys
        raw = v.rings[0]
        n = len(raw)
        v.edges = G.party_edges(v, ctx, exclude)
        self.ring = G.offset_ring_var(raw, [-G.SHARED_INSET if f[2] else G.wall_out(v.top) for f in v.edges[0]])
        self.walls = [K.Wall(self.ring[i], self.ring[(i + 1) % n]) for i in range(n)]
        self.open = [[] for _ in self.walls]        # the holes in every wall
        self.panes = [[] for _ in self.walls]       # the glass in them: (Rect, storey, kind)
        self.info = [{"a": w.a, "b": w.b, "ra": raw[i], "rb": raw[(i + 1) % n], "L": w.L, "n": w.n, "party": v.edges[0][i][0], "outer": True, "st": [],
                      "mid": ((raw[i][0] + raw[(i + 1) % n][0]) / 2, (raw[i][1] + raw[(i + 1) % n][1]) / 2)} for i, w in enumerate(self.walls)]

    def window(self, i, u, width, y0, y1, kind="two", floor=0):
        """A window in wall i, centred on u."""
        w = self.walls[i]
        r = pane(self.mesh, w, u - width / 2, u + width / 2, y0, y1, kind)
        self.open[i].append(K.Rect(u - width / 2, u + width / 2, y0, y1))
        self.panes[i].append((r, floor, kind))
        return r

    def light(self, w, rects, floor, tag, share=1.0, one=False):
        """The windows' light after dark, room by room, as the building is used. one: they are all of one room."""
        lit, v = self.ctx.lit, self.v
        if lit is None or v.use == "none":
            return
        r = random.Random(G.h32(f"{v.key}|{floor}|{tag}|panes"))
        plan = G._floor_plan(self.ctx, v, floor)
        homely = plan is None
        mats = {"retail": "lit_soft", "office": "lit_neutral"}
        spans = None
        for q in rects:
            if one and spans:
                pass
            elif homely:
                room = G._room_schedule(r, v.use)
                warm = r.random() < .6
                if room is None:
                    if one:
                        return
                    continue
                spans, mat = [(room[0], room[1])], "lit_warm" if warm else "lit_soft"
            else:
                if not plan[0] or v.use != "retail" and r.random() > .92 * share:
                    if one:
                        return
                    continue
                spans, mat = [(plan[1] + r.random() * .3, plan[2] + r.random() * .25)], mats.get(v.use, "lit_neutral")
            G._lit_quad(self.ctx, w.a, w.b, w.n, G.LIT_OUT, q.u0 / w.L, q.u1 / w.L, q.y0, q.y1, mat, spans)

    def raise_walls(self, mats, skip=()):
        """Draw every wall round its openings, mats: the material of each storey; and light them."""
        for i, w in enumerate(self.walls):
            if i in skip:
                continue
            for mat, y0, y1 in zip(mats, self.ys, self.ys[1:]):
                sheet(self.mesh, mat, w, y0, y1, [h for h in self.open[i] if h.y0 < y1 and h.y1 > y0])
            for k in sorted({f for _, f, _ in self.panes[i] if f is not None}):
                self.light(w, [r for r, f, _ in self.panes[i] if f == k], k, i)

    def done(self, fronts, rim):
        """Leave behind what the code after build_volume() reads of a building: its walls, fronts and eaves."""
        self.v.closeup = (self.info, [self.info[i] for i in fronts], self.ys)
        self.ctx.record(self.v.rings[0], self.v.base, rim)

    # roofs

    def plate(self, mat, pts, t=.14, under="gw_soffit_paint", edge="gw_board", open=(), m=None):
        """A piece of roof: pts (east, north, height), counter-clockwise from above; its underside t lower
        and a board along the edges listed in `open`."""
        m = m or self.mesh
        m.face(mat, [(x, h, -y) for x, y, h in pts])
        if under:
            m.face(under, [(x, h - t, -y) for x, y, h in [pts[0], *pts[:0:-1]]])      # cut along the same diagonal as the top, or a twisted slope comes through itself
        for i in open:
            (ax, ay, ah), (bx, by, bh) = pts[i], pts[(i + 1) % len(pts)]
            m.face(edge, [(ax, ah - t, -ay), (bx, bh - t, -by), (bx, bh, -by), (ax, ah, -ay)])

    def gable(self, a, b, c, d, y, rise, over=(.45, .45), rake=(.4, .4), skip=((), ()), mat="roof_copper", steps=((1.0, 1.0),), kick=None, **kw):
        """A gabled roof over the plan a, b, c, d (counter-clockwise): gables on a-b and c-d, eaves on b-c
        and d-a, the walls' top at y. over: how far the two eaves stand out; rake: the two gables. skip: for
        each eave the stretches (from, to), in metres along it, that have no overhang. steps: the slope as (share of
        the way to the ridge, share of the rise), more than one for a gambrel. kick: how steeply the overhang falls."""
        mid = lambda p, q: ((p[0] + q[0]) / 2, (p[1] + q[1]) / 2)
        p, q = mid(a, b), mid(c, d)
        L = math.dist(p, q)
        e = ((q[0] - p[0]) / L, (q[1] - p[1]) / L)
        far = lambda z, s: (z[0] + e[0] * s, z[1] + e[1] * s)
        a, b, p0 = far(a, -rake[0]), far(b, -rake[0]), far(p, -rake[0])
        c, d, q0 = far(c, rake[1]), far(d, rake[1]), far(q, rake[1])
        steps = ((0.0, 0.0),) + tuple(steps)
        lerp = lambda s, t, k, h: (s[0] + (t[0] - s[0]) * k, s[1] + (t[1] - s[1]) * k, y + rise * h)
        for (lo0, lo1, hi0, hi1), o, gaps in (((b, c, p0, q0), over[0], [(x + rake[0], z + rake[0]) for x, z in skip[0]]),
                                              ((d, a, q0, p0), over[1], [(x + rake[1], z + rake[1]) for x, z in skip[1]])):
            for (k0, h0), (k1, h1) in zip(steps, steps[1:]):
                self.plate(mat, [lerp(lo0, hi0, k0, h0), lerp(lo1, hi1, k0, h0), lerp(lo1, hi1, k1, h1), lerp(lo0, hi0, k1, h1)], open=(1, 3), **kw)
            if not o:
                continue
            w = K.Wall(lo0, lo1)
            half = math.dist(lo0, hi0)
            fall = o * (rise * steps[1][1] / (steps[1][0] * half) if kick is None else kick)
            for u0, u1 in w.spans(gaps):
                s, t, s1, t1 = w.at(u0), w.at(u1), w.at(u0, o), w.at(u1, o)
                self.plate(mat, [(*s1, y - fall), (*t1, y - fall), (*t, y), (*s, y)], open=(0, 1, 3), **kw)
        return p, q


def peak(L, rise, y, steps=((1.0, 1.0),)):
    """The outline of a gable for sheet(): the height over the wall at u."""
    line = [(0.0, 0.0)] + [(k * L / 2, h * rise) for k, h in steps]
    line += [(L - u, h) for u, h in reversed(line[:-1])]

    def top(u):
        for (u0, h0), (u1, h1) in zip(line, line[1:]):
            if u <= u1 + 1e-6:
                return y + h0 + (h1 - h0) * (u - u0) / (u1 - u0)
        return y
    top.at = [u for u, _ in line]
    return top


# the parts of a timber house

def timbers(m, far, w, y0, y1, holes, b, tag, rails=(), mat="gw_board", top=None, pitch=1.15, d=.03, braces=True, clear=()):
    """Half-timbering on the plaster of the wall w: posts beside every opening and between them, rails at
    the heights `rails` besides the one at the foot, curved braces in the panels at the ends. top: as in
    sheet(), for a gable. clear: (from, to) stretches a roof stands against, without posts. The pattern stays in plain strips on the detail tier."""
    P, R = .15, .17
    spots = [P / 2, w.L - P / 2] + [u for h in holes for u in (h.u0 - .02 - P / 2, h.u1 + .02 + P / 2)]
    spots = sorted(u for u in spots if P / 2 - 1e-6 <= u <= w.L - P / 2 + 1e-6)
    us = []
    for u in spots:
        if us and u - us[-1] < P + .1 and not any(h.u0 < (u + us[-1]) / 2 < h.u1 for h in holes):
            continue
        if us and not any(h.u0 < (u + us[-1]) / 2 < h.u1 for h in holes):
            n = max(1, math.ceil((u - us[-1]) / pitch - .05))
            us += [us[-1] + (u - us[-1]) * k / n for k in range(1, n)]
        us.append(u)
    height = top or (lambda u: y1)
    for u in us:
        t = min(height(max(0.0, u - P / 2)), height(min(w.L, u + P / 2)))
        if t - y0 < R + .12 or any(a < u < b for a, b in clear):
            continue
        for p, q in w.spans([(h.y0, h.y1) for h in holes if h.u0 < u < h.u1], y0 + R, t):
            w.box(m, mat, u - P / 2, u + P / 2, p, q, 0, d, "flr")
            if far is not None:
                w.rect(far, mat, u - P / 2, u + P / 2, p, q, d - .016)
    for y in (y0 + R / 2, *rails):
        if top is None:
            ends = (0.0, w.L)
        else:                                         # as far as the gable is wide at that height
            in_ = [u for u in (w.L * k / 400 for k in range(401)) if height(u) > y + R / 2 + .02]
            if not in_:
                continue
            ends = (in_[0], in_[-1])
        for p, q in w.spans([(h.u0, h.u1) for h in holes if h.y0 < y + R / 2 - .02 and h.y1 > y - R / 2 + .02] + list(clear), *ends, .1):
            w.box(m, mat, p, q, y - R / 2, y + R / 2, 0, d + .006, "ftb")
            if far is not None:
                w.rect(far, mat, p, q, y - R / 2, y + R / 2, d - .01)
    if not braces or len(us) < 3 or top is not None:
        return
    lo, hi = y0 + R, (rails[-1] if rails else y1) - R / 2
    for k in (0, len(us) - 2):
        p, q = us[k] + P / 2, us[k + 1] - P / 2
        if q - p < .45 or any(h.u0 < (p + q) / 2 < h.u1 for h in holes) or any(a < p < b for a, b in clear):
            continue
        s = 1 if k == 0 else -1
        a0 = p if s > 0 else q
        n, t = 6, .15
        arc = lambda r: [(a0 + s * r * (q - p) * math.sin(math.pi / 2 * i / n), hi - (hi - lo) * (1 - r * math.cos(math.pi / 2 * i / n))) for i in range(n + 1)]
        outer, inner = arc(1.0), arc(1.0 - t / min(q - p, hi - lo))
        for (a, b_), (c, e) in zip(zip(outer, inner), zip(outer[1:], inner[1:])):
            quad = K._ccw([a, c, e, b_])
            w.face(m, mat, [(x, y, d - .006) for x, y in quad])


def gable_boards(m, w, y, rise, over, out, mat="gw_board", drop=.5):
    """Bargeboards with flared feet and a turned drop on a gable whose roof stands `over` beyond its eaves
    and `out` in front of the wall."""
    s = rise / (w.L / 2)
    K.bargeboard(m, w.part(-over, w.L + over), 0, w.L + 2 * over, y - s * over + .01, rise + s * over, depth=.3, thick=.05, out=out + .055, kind="curved",
                 drop=drop, mat=mat, effort=2)
    # its back, by the outline K.bargeboard() gives it
    L, c = math.hypot(w.L / 2 + over, rise + s * over), w.L / 2
    for g in (1, -1):
        P = lambda t, k: (c - g * (c + over) * (1 - t) + g * k * (rise + s * over) / L, y - s * over + .01 + (rise + s * over) * t - k * (c + over) / L)
        behind(m, w, mat, [P(0, 0), P(1, 0), (c, y + rise + .01 - .3 * L / (c + over)), P(.4, .3), P(.2, .324), P(.08, .405), P(0, .48)], out + .005)


def stack(mesh, c, eu, y0, y1, hu=.7, hv=.4, pots=2, mat="chimney"):
    """A brick chimney with a corbelled head and clay pots."""
    mesh.box(mat, c, eu, hu, hv, y0, y1 - .42)
    mesh.box(mat, c, eu, hu + .07, hv + .07, y1 - .42, y1 - .12, bottom=True)
    mesh.box("trim_stone", c, eu, hu + .12, hv + .12, y1 - .12, y1, bottom=True)
    w = K.at_point(c, eu, tops=True)
    for k in range(pots):
        u = (k - (pots - 1) / 2) * .55
        K.lathe(mesh.close, w, (u, y1, 0), [(.15, 0), (.15, .06), (.12, .1), (.11, .38), (.135, .42), (.135, .47), (.09, .47)], "kit_pot", back=True)


def wood_window(m, w, r, kind, paint="kit_white", trim="gw_board", effort=2, cap=True, far=None):
    """A wooden casement or sash in flat boards: casing, sill and a small moulded cap."""
    K.window(m, w, r, "hung" if kind == "one" else "casement", mat=paint, sill_mat=trim, head_kind="cap" if cap else "flat", head_mat=trim, sill_h=.07, sill_d=.09,
             head_h=.14, head_d=.045, effort=effort, far=far)
    if kind != "one":
        beads(m, w, r, paint)
    q = r.opening
    if cap:                                                # behind the joints of cap and lintel, where the pale wall would glint through
        high = max(.14, r.painted.y1 - q.y1 + .012)
        w.rect(m, trim, q.u0 - .098, q.u1 + .098, q.y1 + high - .03, q.y1 + high + .8 * (.09 + .3 * high), .042)
    for u0, u1 in ((q.u0 - .11, q.u0 - .02), (q.u1 + .02, q.u1 + .11)):
        w.box(m, trim, u0, u1, q.y0 - .02, q.y1, 0, .032, "flr")


# ---- 10 Lenox Street -------------------------------------------------------------------------------
# A large Tudor Revival house of 1904: shiplap below, half-timbered stucco above, cross gables, dormers, wide
# bargeboards with flared feet and drops, porches (National Register nomination and two local histories).
# Which wing carries which gable, the colours and the places of the porch and the entrance are not surveyed.

def lenox(mesh, v, ctx, exclude, rng):
    h = House(mesh, v, ctx, exclude, [-.2, 4.74, 7.7])
    ws, eave, green = h.walls, h.ys[-1], tone("slate", GREEN_SLATE)
    siding, plaster = tone("clapboard", (196, 186, 166)), "kenmore_stucco"
    F, U = (1.0, 3.3), (5.6, 6.98)                       # sill and head, below and above
    # wall: ((middle, width, kind) below, the same above)
    three, two, one, many = "three", "two", "one", "many"
    plan = {
        0: ([(2.3, 2.1, three), (6.1, 1.25, two), (10.5, 2.5, many), (15.6, 2.1, three)], [(2.3, 1.9, three), (6.1, 1.2, two), (9.2, 1.2, two), (11.8, 1.2, two), (15.6, 1.9, three)]),
        1: ([], []), 4: ([(4.17, 2.7, many)], [(2.6, 1.2, two), (5.75, 1.2, two)]),
        5: ([(2.2, 1.25, two), (6.0, 2.2, three), (9.8, 1.25, two)], [(2.2, 1.2, two), (6.0, 1.9, three), (9.8, 1.2, two)]),
        6: ([(2.3, 1.25, two), (6.3, 1.25, two)], [(4.29, 1.9, three)]),
        7: ([(2.9, 1.25, two)], [(2.9, 1.2, two)]),
        10: ([(2.5, 2.1, three), (7.6, 2.1, three)], [(2.5, 1.9, three), (7.6, 1.9, three)]),
        12: ([(1.45, .62, one), (4.52, 2.6, many), (7.6, .62, one)], [(2.6, 1.2, two), (6.45, 1.2, two)]),
        13: ([(1.26, .62, one)], [(1.26, .6, one)]), 14: ([(1.95, 1.25, two)], [(1.95, 1.2, two)]),
        15: ([(2.6, 1.25, two), (7.0, 2.1, three), (11.4, 2.1, three), (15.8, 2.1, three), (20.2, 1.25, two)],
             [(2.6, 1.2, two), (7.0, 1.9, three), (11.4, 1.2, two), (15.8, 1.9, three), (20.2, 1.2, two)]),
        16: ([(2.5, 2.1, three), (5.3, .62, one), (10.9, .62, one), (13.7, 2.1, three)], [(2.5, 1.9, three), (6.7, 1.2, two), (9.5, 1.2, two), (13.7, 1.9, three)]),
        17: ([(2.6, 2.1, three), (7.0, .62, one), (10.6, .62, one), (14.6, 2.1, three), (19.2, 2.1, three), (23.7, 1.25, two)],
             [(2.6, 1.9, three), (7.2, 1.2, two), (10.4, 1.2, two), (14.6, 1.9, three), (19.2, 1.9, three), (23.7, 1.2, two)]),
        18: ([(3.1, 2.1, three)], [(3.1, 1.9, three)]), 19: ([(2.2, 1.25, two)], [(2.2, 1.2, two)]),
        20: ([(2.5, 1.25, two), (7.0, 2.9, many), (11.5, 1.25, two)], [(2.5, 1.2, two), (5.9, 1.2, two), (8.1, 1.2, two), (11.5, 1.2, two)]),
    }
    porch, door_u = (5.9, 11.7), ws[16].L / 2
    for i, (low, high) in plan.items():
        for u, width, kind in low:
            y0, y1 = F
            if kind == one:
                y0, y1 = 1.45, 3.05
            if i == 17 and porch[0] < u < porch[1]:
                y0, y1 = 1.3, 2.55
            h.window(i, u, width, y0, y1, kind, 0)
        for u, width, kind in high:
            h.window(i, u, width, *U, kind, 1)
    h.raise_walls([siding, plaster])

    # The roofs: one ridge over the long body, and a gable across it on every wing. They run into one another;
    # what is inside the next one is not seen.
    R, boards = h.ring, {"edge": "gw_board", "mat": green}
    A = (R[18], (R[15][0] + (R[15][0] - R[16][0]) * .17, R[15][1] + (R[15][1] - R[16][1]) * .17), R[16], R[17])      # the north wing
    s0, west, east = ws[0], -12.2, 24.05
    X = (.98995, -.14142)                                # along the body; at(x, y): metres from its south-west corner
    at = lambda x, y: (R[0][0] + X[0] * x - X[1] * y, R[0][1] + X[1] * x + X[0] * y)
    mid = 3.92
    h.gable(*A, eave, 4.5, over=(.45, .45), rake=(.42, .42), **boards)
    # the body, its north side in two pieces: the wall stands back beside the north wing
    tip = eave + 4.2
    ridge = lambda x: (*at(x, mid), tip)
    body_s = [(*s0.at(west), eave), (*s0.at(19.9), eave), ridge(east), ridge(west)]
    h.plate(green, body_s, open=(1, 3))
    g0, g1 = 6.35, 14.65                                    # the cross gable on the south wall
    for u0, u1 in ((0.45, g0), (g1, 19.85)):
        a, b = s0.at(u0), s0.at(u1)
        c, d = s0.at(u0, .45), s0.at(u1, .45)
        h.plate(green, [(*c, eave - .45), (*d, eave - .45), (*b, eave), (*a, eave)], open=(0, 1, 3))
    h.plate(green, [(*at(19.9, 8.1), eave), (*at(8.42, 8.2), eave), ridge(8.42), ridge(east)], open=(1, 3))
    h.plate(green, [(*at(8.5, 8.2), eave), (*at(-.6, 8.2), eave), ridge(-.6), ridge(8.5)], under=None)
    a, b, c, d = at(19.9, 8.1), at(8.42, 8.2), at(19.9, 8.55), at(8.42, 8.65)
    h.plate(green, [(*c, eave - .45), (*d, eave - .45), (*b, eave), (*a, eave)], open=(0, 1, 3))
    a, b, c, d = at(-.5, 6.72), at(-4.6, 6.74), at(-.5, 7.17), at(-4.6, 7.19)
    h.plate(green, [(*a, eave), (*b, eave), ridge(-12.2), ridge(-.5)], open=(1, 3))
    h.plate(green, [(*c, eave - .5), (*d, eave - .5), (*b, eave), (*a, eave)], open=(0, 1, 3))
    for corner in ([(18.2, -.62), (19.9, -.62), (19.9, 1.34), (18.2, 1.34)], [(18.75, 6.9), (19.9, 6.9), (19.9, 8.15), (18.75, 8.15)]):
        mesh.flat("gw_soffit_paint", [[at(*q) for q in corner]], eave - .02, False)      # over the two nooks beside the east wing
    # the gables across it: the west part of the south front, the bay in it, the north front, the east wing
    B = (R[20], R[21], at(-.02, mid), at(-14.03, mid))
    h.gable(*B, eave, 4.15, over=(.45, .45), rake=(.42, 0.0), skip=((), ((0.0, 1.1),)), **boards)
    S = (s0.at(g0 + .15), s0.at(g1 - .15), at(g1 - .15, mid), at(g0 + .15, mid))
    h.gable(*S, eave, 3.75, over=(.4, .4), rake=(.42, 0.0), **boards)
    N = (R[12], R[13], at(-.57, mid), at(8.47, mid))
    h.gable(*N, eave, 4.0, over=(.4, .4), rake=(.42, 0.0), **boards)
    E = (R[4], R[5], R[6], R[7])
    h.gable(*E, eave, 4.2, over=(.45, .45), rake=(.42, .42), skip=(((3.4, 8.6),), ()), **boards)
    ew = ws[5]
    Ec = (ew.at(3.4), ew.at(8.6), ew.at(8.6, -2.9), ew.at(3.4, -2.9))
    h.gable(*Ec, eave, 2.5, over=(.35, .35), rake=(.42, 0.0), **boards)

    # the plaster in the gables, each with a small window in its middle, and its timber
    m, far, b = mesh.close, mesh.detail, v.key
    gables = [(K.Wall(R[18], A[1]), 4.5, .45, None), (ws[16], 4.5, .45, (1.7, 1.15, 8.95, three)), (ws[20], 4.15, .45, (1.2, 1.1, 8.85, two)),
              (s0.part(g0 + .15, g1 - .15), 3.75, .4, (1.2, 1.05, 8.7, two)), (ws[12], 4.0, .4, (1.2, 1.05, 8.75, two)), (ws[4], 4.2, .45, (1.2, 1.05, 8.8, two)),
              (ws[6], 4.2, .45, (1.2, 1.05, 8.8, two)), (ew.part(3.4, 8.6), 2.5, .35, (.9, .8, 8.35, two))]
    attic = []
    for k, (w, rise, over, win) in enumerate(gables):
        holes, top = [], peak(w.L, rise, eave)
        if win:
            width, high, foot, kind = win
            holes = [K.Rect(w.L / 2 - width / 2, w.L / 2 + width / 2, foot, foot + high)]
            r = pane(h.mesh, w, holes[0].u0, holes[0].u1, foot, foot + high, kind)
            attic.append((w, r, kind))
            h.light(w, [r], 2, f"attic{k}", .4)
        sheet(mesh, plaster, w, eave, 999.0, holes, top)
        if win:
            timbers(m, far if k in (1, 2, 3) else None, w, eave - .02, None, holes, b, f"g{k}", rails=(foot - .1, foot + high + .1) if rise > 3 else (foot - .1,), top=top)
            gable_boards(m, w, eave, rise, over, .42)
        else:
            gable_boards(m, w, eave, rise, over, .42, drop=0)
    # two dormers on the west slope
    ww = ws[17]
    slope = 4.5 / (ws[16].L / 2)
    for u in (12.4, 20.6):
        o, wide, y0, y1 = -1.35, 1.7, eave + 1.35 * slope - .1, 9.72
        front, back = ww.part(u - wide / 2, u + wide / 2).out(o), (y1 - eave) / slope + o + .1
        hole = K.Rect(.26, wide - .26, y0 + .24, y1 - .14)
        sheet(mesh, plaster, front, y0, y1, [hole])
        r = pane(h.mesh, front, hole.u0, hole.u1, hole.y0, hole.y1, two)
        h.light(front, [r], 2, f"dormer{u}", .4)
        for g, s in ((0.0, 1), (wide, -1)):                  # its cheeks run back into the roof
            p, q = front.at(g, -back), front.at(g)
            mesh.wall(plaster, *((p, q) if s > 0 else (q, p)), y0, y1)
        sheet(mesh, plaster, front, y1, 999.0, (), peak(wide, .85, y1))
        h.gable(front.at(0), front.at(wide), front.at(wide, -back - 1.4), front.at(0, -back - 1.4), y1, .85, over=(.2, .2), rake=(.25, 0.0), t=.1, **boards)
        wood_window(m, front, r, two, effort=1)
        gable_boards(m, front, y1, .85, .2, .25, drop=0)
    # chimneys, as a house of its age has them; where they stand is not surveyed
    stack(mesh, at(-9.0, 5.2), X, 9.5, 13.9, .85, .42, 3)
    stack(mesh, at(17.0, 4.6), X, 10.5, 13.5, .62, .42, 2)
    lenox_dress(h, v, ctx, plan, attic, porch, door_u, siding, eave)
    h.done([16], eave)
    return 13.9


def lenox_dress(h, v, ctx, plan, attic, porch, door_u, siding, eave):
    """Boards, windows, entrance, porch and pipes of the Lenox Street house."""
    mesh, ws, b = h.mesh, h.walls, v.key
    m, far = mesh.close, mesh.detail
    board = "gw_board"
    n = len(ws)
    convex = [ws[i - 1].eu[0] * ws[i].eu[1] - ws[i - 1].eu[1] * ws[i].eu[0] > .3 for i in range(n)]     # at the start of wall i
    for i, w in enumerate(ws):
        for r, floor, kind in h.panes[i]:
            wood_window(m, w, r, kind, effort=2)
        ups = [q for q in h.open[i] if q.y0 > 4.8]
        timbers(m, far, w, 4.74, eave - .1, ups, b, str(i), rails=(5.46, 7.1), clear=())
        if convex[i]:
            K.corner_board(m, (ws[i - 1].a, w.a, w.b), .55, 4.5, .13, .028, "gw_trim_paint")
    # the beam under the overhanging storey, on brackets, and the foot of the wall
    K.sweep(far, h.ring, [(0, 0), (.12, .03), (.12, .2), (0, .26)], board, 4.48, closed=True)
    door = (door_u - 1.35, door_u + 1.35)
    out_u = 13.6                                           # a second way out, on the yard side
    out = (out_u - .62, out_u + .62)
    for w in ws:
        if w.L > 2.2:
            K.brackets(m, w, 4.49, board, pitch=2.4 if w.L > 5 else w.L - .7, h=.3, d=.115, width=.13, style="ogee", margin=.35, effort=2)
    gaps = {16: [door], 15: [out], 17: [(porch[0] - .02, porch[1] + .02)]}
    skirt(far, ws, gaps, [(.06, 0), (.06, .5)], "blk_granite")
    skirt(m, ws, gaps, [(.06, 0), (.085, .0), (.085, .06), (0, .1)], "gw_trim_paint", .5)
    lenox_door(h, v, ctx, door_u)
    lenox_porch(h, v, ctx, porch)
    w = ws[15]
    q = glass_door(mesh, ctx, w, out_u, .12, .92, style="half9", mat="kit_green", frame_mat="gw_trim_paint", off=21.0, handle="lever", metal="kit_steel", hinged=True, kick=True, closed_by=True)
    K.door_case(m, w, q, "plain", board, width=.11, d=.035)
    w.box(mesh, "blk_granite", out_u - .7, out_u + .7, -.2, .1, 0, 1.05, "flrt")
    K.nosings(m, w, out_u - .7, out_u + .7, [(1.05, .1)])
    K.wall_pack(m, w, out_u, q.y1 + .45)
    K.glow(ctx, w, K.Rect(out_u - .1, out_u + .1, q.y1 + .35, q.y1 + .45), o=.14, mat="lit_warm", on=17.0, off=30.8)
    for w, r, kind in attic:
        wood_window(m, w, r, kind, effort=1)
    # gutters on the open eaves, rain pipes, and the things a school in an old house hangs on its back walls
    for i, (u0, u1) in {15: (.6, 22.0), 17: (.2, 26.2), 7: (.4, 5.4), 10: (.4, 9.6)}.items():
        w = ws[i].part(u0, u1)
        rafters(m, ws[i], eave, .45, .25 if i in (15, 17) else .45, u0, u1, .85, (.08, .13), "gw_board")
        K.gutter(m, w, eave - (.22 if i in (15, 17) else .42), "kit_lead", .13, out=.44, kind="half")        # 1 cm into the fascia: no sky between them
    over = [(-.2, .6, .09), (4.48, 4.74, .13)]
    for i, items, tag in ((15, ("pipe", "meter", "louvre"), "e"), (17, ("pipe", "pipe2"), "w"), (0, ("gas", "tap", "conduit", "pack"), "s"),
                          (10, ("pipe", "tap"), "n"), (7, ("pipe",), "ew"), (4, ("louvre",), "se"), (18, ("dryer",), "sw")):
        room = Room(ws[i], h.open[i])
        if i == 17:
            room.block(porch[0] - .3, porch[1] + .3, -.2, 3.9)
        if i == 15:
            room.block(out[0] - .1, out[1] + .1, -.2, 3.3)
        services(m, ctx, b, room, items, tag, eave - .62, pipe="kit_lead", over=over)


def lenox_door(h, v, ctx, u):
    """The level entrance in the north wing: a pair of glazed leaves under a small gabled hood."""
    mesh, w, i = h.mesh, h.walls[16], 16
    m, far, board = mesh.close, mesh.detail, "gw_board"
    q = glass_door(mesh, ctx, w, u, .02, .86, leaves=2, style="half", mat="kit_oak", frame_mat="gw_trim_paint", transom=.45, bars=(2, 4), side=.3, behind="lobby",
                   handle="lever", metal="kit_brass", kick=True, hinged=True, closed_by=True)
    G.door_note(v, h.info[i], w.at(u), .9, 0.0, 2.2, "big")
    for u0, u1 in ((q.u0 - .16, q.u0), (q.u1, q.u1 + .16)):
        w.box(m, board, u0, u1, 0, q.y1 + .16, 0, .066, "flr")
        w.box(m, board, u0 - .02, u1 + .02, 0, .3, 0, .086, "flrt")
    w.box(m, board, q.u0 - .16, q.u1 + .16, q.y1, q.y1 + .16, 0, .072, "fb")
    # the hood
    a, e, y, out = u - 1.75, u + 1.75, 3.2, 1.15
    hood = (w.at(a, out), w.at(e, out), w.at(e), w.at(a))
    h.gable(*hood, y, 1.05, over=(.15, .15), rake=(.12, 0.0), t=.1, mat=tone("slate", GREEN_SLATE))
    f = w.part(a, e).out(out)
    sheet(mesh, "kenmore_stucco", f, y, 999.0, (), peak(3.5, 1.05, y))
    mesh.face("gw_soffit_paint", [w.P(a, y, out), w.P(a, y, 0), w.P(e, y, 0), w.P(e, y, out)])
    w.box(mesh, board, a, e, y - .2, y, out - .14, out, "flrb")
    for s in (a + .07, e - .07):
        w.box(mesh, board, s - .07, s + .07, y - .2, y, 0, out - .14, "lrb")
        w.bracket(m, board, [(0, 2.35), (.1, 2.35), (.2, 2.6), (.42, 2.82), (.8, 2.95), (1.0, 3.0), (0, 3.0)], s - .06, s + .06)
    timbers(m, None, f, y - .02, None, [], v.key, "hood", rails=(), top=peak(3.5, 1.05, y), pitch=.6)
    gable_boards(m, f, y, 1.05, .15, .12, drop=.35)
    for s in (-1, 1):
        lamp(m, ctx, w, u + s * (q.u1 - q.u0 + .75) / 2, 2.1)
    K.numerals(m, w, u, q.y1 + .08, "10", h=.11, mat="kit_brass", o=.075)
    K.bell_push(m, w, q.u1 + .3, 1.05, "kit_steel", "plate")
    K.intercom(m, w, q.u1 + .3, 1.45, (1, 2), "kit_brass")


def lenox_porch(h, v, ctx, span):
    """The open porch on the west side: floor, six posts, a rail with turned-in brackets, a lean-to roof."""
    mesh, w, b = h.mesh, h.walls[17], v.key
    m, far, board, paint = mesh.close, mesh.detail, "gw_board", "gw_trim_paint"
    a, e = span
    D, Y = 2.2, .35
    w.box(mesh, tone("wood", (128, 122, 112)), a, e, Y - .05, Y, 0, D + .04, "flrt")
    w.box(mesh, paint, a + .05, e - .05, -.2, Y - .05, 0, D, "flr")
    gate = ((a + e) / 2 - .75, (a + e) / 2 + .75)
    w.box(mesh, "blk_granite", gate[0] - .1, gate[1] + .1, -.2, .175, D, D + .4, "flrt")
    K.nosings(m, w, gate[0] - .1, gate[1] + .1, [(D + .4, .175)])
    posts = [a + .09, gate[0], gate[1], e - .09]
    for u in posts:
        w.box(mesh, paint, u - .07, u + .07, Y, 2.72, D - .16, D - .02, "flrk")
        for y0, y1, lid in ((Y, Y + .22, "t"), (2.56, 2.72, "b")):
            w.box(m, paint, u - .095, u + .095, y0, y1, D - .185, D + .005, "flrk" + lid)
    for u in (a + .09, e - .09):
        w.box(m, paint, u - .07, u + .07, Y, 2.72, 0, .1, "flr")
    w.box(mesh, paint, a, e, 2.72, 2.95, D - .17, D, "flrkb")
    for u in (a + .08, e - .08):
        w.box(mesh, paint, u - .08, u + .08, 2.72, 2.95, 0, D - .17, "lrb")
    roof = [(*w.at(a - .25, D + .35), 2.95), (*w.at(e + .25, D + .35), 2.95), (*w.at(e + .25), 3.95), (*w.at(a - .25), 3.95)]
    h.plate(tone("slate", GREEN_SLATE), roof, t=.12, open=(0, 1, 3))
    for u, s in ((a, -1), (e, 1)):                              # its two ends, boarded
        q = [(u, 2.95, 0), (u, 2.95, D), (u, 3.0, D), (u, 3.86, 0)]
        w.face(mesh, paint, q)                                  # seen from inside the porch as well
        w.face(mesh, paint, q[::-1])
    K.flashing(m, w.part(a - .25, e + .25), 3.94, .16, "kit_lead")
    for x in range(int((e - a) / .45) + 1):                     # rafter feet
        u = a + .1 + x * (e - a - .2) / int((e - a) / .45)
        w.box(m, paint, u - .03, u + .03, 2.78, 2.9, D, D + .28, "flrb")
    for u, s in ((posts[0], 1), (posts[1], -1), (posts[1], 1), (posts[2], -1), (posts[2], 1), (posts[3], -1)):
        x = lambda t: u + s * (.07 + t)
        knee = [(x(0), 2.72), (x(0), 2.3), (x(.05), 2.3), (x(.12), 2.5), (x(.26), 2.64), (x(.42), 2.68), (x(.42), 2.72)]
        w.slab(m, paint, knee, D - .13, D - .05)
        behind(m, w, paint, knee, D - .13)
    rail = lambda p: K.railing(m, w, [(u, Y, o) for u, o in p], h=.9, mat=paint, pitch=.12, bar=.028, top="flat", newels=None, low=.1, effort=2)
    rail([(posts[0] + .07, D - .09), (posts[1] - .07, D - .09)])
    rail([(posts[2] + .07, D - .09), (posts[3] - .07, D - .09)])
    rail([(a + .09, .1), (a + .09, D - .16)])
    rail([(e - .09, .1), (e - .09, D - .16)])
    u = (a + e) / 2
    q = glass_door(mesh, ctx, w, u, Y, .92, 2.05, style="half9", mat="kit_green", frame_mat=paint, off=22.0, hinged=True, kick=True, sill_mat="kit_oak")
    K.door_case(m, w, q, "plain", board, width=.11, d=.035)
    lamp(m, ctx, w, u + 1.06, 2.2)


# ---- 141 Carlton Street -----------------------------------------------------------------------------
# A stone cottage of 1864, raised in 1903 by a storey under a gambrel roof (the map's tag), its shingles
# replaced with stucco in 1970 (a local history, which gives a porch too). The colours, the windows and the
# place of the porch are not surveyed.

def rafters(m, w, y, over, fall, u0=.2, u1=None, pitch=.6, size=(.07, .14), mat="gw_beam_paint"):
    """Rafter feet under an eave that stands `over` out from the wall top at y and falls by `fall`."""
    a, b = u0, (w.L if u1 is None else u1) - .2
    n = max(1, round((b - a) / pitch))
    s = fall / over
    for k in range(n + 1):
        u = a + (b - a) * k / n
        z = lambda o: y - .15 - s * o
        w.bracket(m, mat, [(0, z(0) - size[1]), (over - .13, z(over - .13) - size[1]), (over - .05, z(over - .05) - .05), (over - .05, z(over - .05)), (0, z(0))], u - size[0] / 2, u + size[0] / 2)


def rake_boards(m, w, line, out, depth=.24, thick=.05, mat="gw_trim_paint"):
    """Boards along any gable outline `line` ((u, y) from the left foot over the ridge to the right one)."""
    mit = K._mitres(line, False)
    low = [(u + x * depth, y + z * depth) for (u, y), (x, z) in zip(line, mit)]
    g = K.Wall(w.at(0, out - thick), w.at(w.L, out - thick), tops=True)      # its top edge shows along the slope
    for a, b, c, d in zip(line, line[1:], low[1:], low):
        g.slab(m, mat, [a, b, c, d], 0, thick)
        behind(m, w, mat, [a, b, c, d], out - thick)
    K.trim(m, g, line[::-1], [(-.075, thick), (-.06, thick + .025), (0, thick + .025), (0, thick)], mat)


# The cottage's stone: grey to brown, no two blocks quite alike, in pale lime mortar. The colours are not surveyed.
RUBBLE = (((151, 142, 127), 5), ((139, 132, 120), 4), ((162, 152, 134), 3), ((126, 122, 116), 2), ((149, 134, 113), 2))
LIME_MORTAR = (164, 157, 142)
RUBBLE_D = .015                                            # how far a corner stone stands before the mortar


def rubble(m, walls, convex, holes, y0, y1, key):
    """Squared rubble brought to level courses about half a metre high: every stone with worn edges of its own,
    a little askew, one, two or three to a course; long and short stones in turn at the corners. walls: all of a
    house in turn; convex[i]: wall i starts at an outer corner; holes[i]: the openings in it."""
    r = K.rng(key, "rubble")
    tones = [tone("laid_rockface", c) for c, n in RUBBLE for _ in range(n)]
    n = round((y1 - y0) / .5)
    high = [r.choice((.44, .5, .56)) for _ in range(n)]
    ys = [y0 + (y1 - y0) * sum(high[:k]) / sum(high) for k in range(n + 1)]
    mortar = tone("trim_stone", LIME_MORTAR)

    def stone(w, a, b, c, d, left=False, right=False):
        """One stone in a..b, c..d; left, right: it turns the corner there."""
        g, e, o = .007, .02, RUBBLE_D if left or right else r.choice((.01, .014, .018))
        lean = (0, 0) if left or right else r.choice(((0, 0), (.004, .003), (-.004, .003), (.004, -.003), (-.004, -.003)))
        nick = [(0, 0), (0, 0)] if left or right else [(r.choice((0, .006)), r.choice((0, .006))) for _ in range(2)]
        U0, U1, Y0, Y1 = a + (0 if left else g), b - (0 if right else g), c + g, d - g
        low = [(U0, Y0 + nick[0][0]), (U1, Y0), (U1, Y1 - nick[1][0]), (U0, Y1)]
        up = [(U0 + e + nick[0][1], Y0 + e), (U1 - e, Y0 + e + nick[1][1]), (U1 - e, Y1 - e), (U0 + e, Y1 - e)]
        if left:
            up[0], up[3] = (a - o, Y0 + e), (a - o, Y1 - e)
        if right:
            up[1], up[2] = (b + o, Y0 + e), (b + o, Y1 - e)
        z = lambda u, y: o + lean[0] * (2 * u - U0 - U1) / (U1 - U0) + lean[1] * (2 * y - Y0 - Y1) / (Y1 - Y0)
        mat = r.choice(tones)
        w.face(m, mat, [(u, y, z(u, y)) for u, y in up])
        for i in range(4):
            j = (i + 1) % 4
            if not (i == 1 and right or i == 3 and left):
                p, q, s, t = low[i], low[j], up[j], up[i]
                w.face(m, mat, [(*p, .002), (*q, .002), (*s, z(*s))])
                w.face(m, mat, [(*p, .002), (*s, z(*s)), (*t, z(*t))])

    def fill(w, a, b, c, d):
        """Stones from a to b in one course."""
        while b - a > .02:
            wide = r.choice((.34, .42, .5, .62, .74, .9))
            if b - a - wide < .3:
                wide = b - a if b - a < .95 else (b - a) / 2
            e = a + wide
            if d - c < .3 or wide < .56 and r.random() < .55:
                stone(w, a, e, c, d)
            else:
                mid = c + (d - c) * r.choice((.36, .44, .5, .58, .66))
                cut = r.choice((.34, .4, .6, .66))
                for k, (p, q) in enumerate(((c, mid), (mid, d))):
                    at = a + wide * (cut if k else 1 - cut)
                    if wide > .56 and (r.random() < .75 or q - p < .2 and wide > .7):
                        stone(w, a, at, p, q)
                        stone(w, at, e, p, q)
                    else:
                        stone(w, a, e, p, q)
            a = e

    N = len(walls)
    for i, w in enumerate(walls):
        for q in K._around_gaps(K.Rect(0, w.L, y0, y1), holes[i]):
            w.rect(m, mortar, *q, .002)
        for k, (c, d) in enumerate(zip(ys, ys[1:])):
            for a, b in w.spans([(q.u0, q.u1) for q in holes[i] if q.y0 < d and q.y1 > c]):
                long = (k + i) % 2
                if convex[i] and a < .01:
                    e = min(.62 if long else .34, b)
                    stone(w, a, e, c, d, left=True)
                    a = e
                if convex[(i + 1) % N] and b > w.L - .01 and b - a > .1:
                    e = max(w.L - (.34 if long else .62), a)
                    e = a if e - a < .16 else e
                    stone(w, e, b, c, d, right=True)
                    b = e
                fill(w, a, b, c, d)
            for q in holes[i]:                              # what is left of the course under and over an opening
                for p, t in ((c, min(d, q.y0)), (max(c, q.y1), d)):
                    if q.y0 < d and q.y1 > c and t - p > .09:
                        fill(w, q.u0, q.u1, p, t)


def shed_dormer(h, w, u, wide, o, y0, y1, back, kinds, tag, wall, roof, fall=.3):
    """A long dormer under a lean-to roof, its front o behind the wall w, `back` deep. kinds: its windows."""
    mesh, m = h.mesh, h.mesh.close
    f = w.part(u - wide / 2, u + wide / 2).out(o)
    n = len(kinds)
    holes = [K.Rect(wide * (k + .5) / n - wd / 2, wide * (k + .5) / n + wd / 2, y0 + .32, y1 - .2) for k, (wd, _) in enumerate(kinds)]
    sheet(mesh, wall, f, y0, y1, holes)
    rs = [pane(h.mesh, f, q.u0, q.u1, q.y0, q.y1, kind) for q, (_, kind) in zip(holes, kinds)]
    h.light(f, rs, 2, tag, .5)
    for g, s in ((0.0, 1), (wide, -1)):
        p, q = (g, y0, 0), (g, y0, -back)
        t = [q, p, (g, y1, 0), (g, y1 + fall * .8, -back)]
        f.face(mesh, wall, t if s > 0 else t[::-1])
    e = lambda x, z, y: (*f.at(x, z), y)
    h.plate(roof, [e(-.25, .3, y1 - .02), e(wide + .25, .3, y1 - .02), e(wide + .25, -back, y1 + fall), e(-.25, -back, y1 + fall)], t=.12, edge="gw_trim_paint", open=(0, 1, 3))
    return f, rs


def cottage(mesh, v, ctx, exclude, rng):
    h = House(mesh, v, ctx, exclude, [-.2, 3.75, 7.7])
    ws, R, eave = h.walls, h.ring, h.ys[-1]
    stone, plaster, roof = tone("rockface", (146, 138, 124)), tone("stucco", (208, 198, 176)), "slate"
    F, U = (1.15, 2.85), (4.75, 6.45)
    two, three, one = "two", "three", "one"
    n, w3 = (1.0, two), (1.95, three)
    door_u = 2.7
    plan = {
        0: ([(3.07, *w3)], [(1.7, *n), (4.45, *n)]), 1: ([(2.1, *n), (5.07, *w3), (8.05, *n)], [(2.1, *n), (5.07, *w3), (8.05, *n)]),
        2: ([(3.1, *w3)], [(1.75, *n), (4.45, *n)]), 3: ([(1.9, *n)], [(1.9, *n)]),
        4: ([(6.4, *w3), (10.1, *n)], [(2.7, *n), (6.15, *n), (9.6, *n)]), 5: ([(2.1, *n), (5.1, *n), (8.2, *w3), (11.3, *n), (14.3, *n)], [(2.1, *n), (5.1, *n), (8.2, *w3), (11.3, *n), (14.3, *n)]),
        6: ([(2.6, *n), (6.2, *w3), (9.8, *n)], [(2.6, *n), (6.2, *n), (9.8, *n)]), 7: ([], [(1.25, .6, one)]),
    }
    for i, sides in plan.items():
        for k, row in enumerate(sides):
            for u, width, kind in row:
                h.window(i, u, width, *(F, U)[k], kind, k)
    h.raise_walls([stone, plaster])
    big, small = ((.151, .449), (1.0, 1.0)), ((.148, .47), (1.0, 1.0))
    look = {"mat": roof, "edge": "gw_trim_paint", "under": "gw_beam_paint"}
    at = lambda i, u, o=0.0: ws[i].at(u, o)
    a, b, c, d = R[6], R[7], R[4], R[5]
    # the eave of the main roof stops where the wing's roof comes through it
    h.gable(a, b, c, d, eave, 4.43, over=(.5, .5), rake=(.45, .45), skip=(((2.6, 12.55),), ()), steps=big, kick=.45, **look)
    inner = lambda p, q, t: (p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t)
    e0, e1 = R[0], R[3]                                  # the wing: its ridge runs back into the main roof
    back = lambda p, q: inner(p, q, 1.0 + 3.0 / math.dist(p, q))
    h.gable(R[1], R[2], back(R[2], e1), back(R[1], e0), eave, 3.4, over=(.5, .5), rake=(.45, 0.0), skip=(((6.3, 99.0),), ((-9.0, 2.85),)), steps=small, kick=.45, **look)
    m, far, key = mesh.close, mesh.detail, v.key
    attic = []
    for k, (w, rise, steps, wins) in enumerate(((ws[4], 4.43, big, [(4.95, .95, 8.55, 10.0, two), (7.35, .95, 8.55, 10.0, two)]), (ws[6], 4.43, big, [(4.95, .95, 8.55, 10.0, two), (7.35, .95, 8.55, 10.0, two)]),
                                             (ws[1], 3.4, small, [(5.07, 1.2, 8.5, 9.85, two)]))):
        holes = [K.Rect(u - wd / 2, u + wd / 2, y0, y1) for u, wd, y0, y1, _ in wins]
        sheet(mesh, plaster, w, eave, 999.0, holes, peak(w.L, rise, eave, steps))
        rs = [pane(h.mesh, w, q.u0, q.u1, q.y0, q.y1, x[4]) for q, x in zip(holes, wins)]
        h.light(w, rs, 2, f"attic{k}", .5)
        attic += [(w, r) for r in rs]
        out = [(-.5, eave - .225)] + [(q, eave + rise * z) for q, z in [(0, 0)] + [(t * w.L / 2, z) for t, z in steps]]
        line = out + [(w.L - u, y) for u, y in reversed(out[:-1])]
        rake_boards(m, w, line, .5)
        K.louvre(m, w, K.Rect(w.L / 2 - .22, w.L / 2 + .22, eave + rise - 1.35, eave + rise - .85), mat="gw_trim_paint", pitch=.07, depth=.03, effort=2)
    dormers = [shed_dormer(h, ws[5], 8.2, 5.4, -.45, 8.45, 10.35, 2.75, ((1.0, two), (1.0, two), (1.0, two)), "dw", plaster, roof),
               shed_dormer(h, K.Wall(at(3, 0), at(3, ws[3].L)), 2.05, 2.3, -.45, 8.45, 10.35, 2.75, ((1.3, two),), "de", plaster, roof)]
    stack(mesh, at(6, 7.9, -7.2), ws[6].eu, 11.0, 13.6, .62, .42, 2)

    # the slates of the steep lower slopes, each course lapping the one below
    for i, half, rise, (k, t), u0, u1 in ((5, 6.2, 4.43, big[0], -.45, 16.88), (0, 5.07, 3.4, small[0], 0, 6.59), (2, 5.07, 3.4, small[0], -.45, 6.2)):
        K.slate_rows(m, ws[i].out(.5), eave - .225, eave, .5, course=.19, u0=u0, u1=u1, effort=1)
        K.slate_rows(m, ws[i], eave, eave + rise * t, half * k, course=.19, u0=u0, u1=u1, effort=1)
    # windows: stone sills and lintels in the stone storey, wood in the stucco
    for i, w in enumerate(ws):
        for r, k, kind in h.panes[i]:
            style = "casement" if kind == three else "hung"
            if k == 0:
                K.window(m, w, r, style, mat="kit_white", sill_mat="gw_puddingstone", head_kind="flat", sill_h=.13, sill_d=.09, head_h=.3, head_d=.035, effort=2, far=far)
            else:
                K.window(m, w, r, style, mat="kit_white", sill_mat="gw_trim_paint", head_kind="cap", sill_h=.06, sill_d=.08, head_h=.12, head_d=.04, effort=2 if w.L > 3 else 1)
            if style == "casement":
                beads(m, w, r)
    for w, r in attic + [(f, r) for f, rs in dormers for r in rs]:
        K.window(m, w, r, "casement" if r.w > 1.0 else "hung", mat="kit_white", sill_mat="gw_trim_paint", head_kind="flat", sill_h=.06, sill_d=.07, head_h=.1, head_d=.03, effort=1)
    # the stones of the ground storey, its foot and its weathered top, where the stucco begins
    porch = (door_u - 1.3, door_u + 1.3)
    convex = [ws[i - 1].eu[0] * ws[i].eu[1] - ws[i - 1].eu[1] * ws[i].eu[0] > .3 for i in range(len(ws))]
    holes = [[q for q in h.open[i] if q.y0 < 3] + ([K.Rect(door_u - .66, door_u + .66, 0, 2.58)] if i == 4 else []) for i in range(len(ws))]
    rubble(m, ws, convex, holes, .5, 3.68, key)
    for i, w in enumerate(ws):                              # joints in the dressed stones of the foot and of the course over it
        for y0, y1, o, step in ((.0, .42, .081, .95), (3.69, 3.79, .051, 1.3)):
            for u in (w.L * k / max(1, round(w.L / step)) for k in range(1, round(w.L / step))):
                if y0 or i != 4 or not porch[0] - .1 < u < porch[1] + .1:
                    w.rect(m, "kit_mortar", u - .003, u + .003, y0, y1, o)
    skirt(far, ws, {4: [porch]}, [(.08, 0), (.08, .42), (0, .52)], "gw_puddingstone")
    K.sweep(far, h.ring, [(0, 0), (.05, .03), (.05, .13), (0, .2)], "gw_puddingstone", 3.66, closed=True)
    # eaves: rafter feet and gutters
    for i, u0, u1 in ((5, 0, ws[5].L), (3, 0, ws[3].L), (7, 0, 2.3), (0, 0, 6.14), (2, 0, 6.2)):
        rafters(m, ws[i], eave, .5, .225, u0 + .12, u1 - .05)
        K.gutter(m, ws[i].part(u0, u1), eave - .24, "kit_bronze", .12, out=.49, kind="half")
    cottage_door(h, v, ctx, door_u, stone)
    over = [(-.2, .52, .08), (3.66, 3.86, .06)]
    for i, items, tag in ((5, ("pipe", "louvre"), "w"), (6, ("meter", "gas", "tap", "camera"), "s"), (1, ("dryer", "conduit"), "e"), (0, ("pipe",), "es"), (2, ("pipe",), "en")):
        services(m, ctx, key, Room(ws[i] if "pipe" in items else ws[i].out(RUBBLE_D), h.open[i]), items, tag, eave - .5, pipe="kit_bronze", over=over)
    h.done([4], eave)
    return 13.6


def cottage_door(h, v, ctx, u, stone):
    """The small open porch: two steps, two square posts, a gabled roof."""
    mesh, w, i = h.mesh, h.walls[4], 4
    m, far, paint, wood = mesh.close, mesh.detail, "gw_trim_paint", "gw_beam_paint"
    Y, D, half = .34, 1.55, 1.25
    w.box(mesh, "gw_puddingstone", u - half, u + half, -.2, Y, 0, D, "flrt")
    w.box(mesh, "gw_puddingstone", u - .85, u + .85, -.2, .17, D, D + .34, "flrt")
    K.nosings(m, w, u - half, u + half, [(D, Y)], "gw_puddingstone")
    K.nosings(m, w, u - .85, u + .85, [(D + .34, .17)], "gw_puddingstone")
    q = glass_door(mesh, ctx, w, u, Y, 1.0, 2.08, style="half9", mat="kit_green", frame_mat=paint, hinged=True, kick=True, slot=True, sill_mat="kit_oak")
    G.door_note(v, h.info[i], w.at(u), .5, Y, Y + 2.08, "row")
    K.door_case(m, w, q, "plain", paint, width=.1, d=.06)
    w.box(m, "gw_puddingstone", q.u0 - .3, q.u1 + .3, q.y1 + .1, q.y1 + .4, 0, .035, "flrtb")
    top = 2.72
    for s in (-1, 1):
        x = u + s * (half - .12)
        w.box(mesh, wood, x - .08, x + .08, Y, top, D - .24, D - .08, "flrk")
        for y0, y1, lid in ((Y, Y + .2, "t"), (top - .14, top, "b")):
            w.box(m, wood, x - .11, x + .11, y0, y1, D - .27, D - .05, "flrk" + lid)
        w.box(m, wood, x - .07, x + .07, Y, top, 0, .08, "flr")
        w.box(mesh, wood, x - .07, x + .07, top, top + .2, 0, D - .06, "lrbf")
        z = -s
        knee = [(x + z * .08, top - .55), (x + z * .55, top), (x + z * .41, top), (x + z * .08, top - .39)]
        w.slab(m, wood, knee, D - .2, D - .12)
        behind(m, w, wood, knee, D - .2)
    f = w.part(u - half - .05, u + half + .05).out(D - .02)
    w.box(mesh, wood, u - half, u + half, top, top + .2, D - .22, D - .06, "fkb")
    base, rise = top + .2, .95
    hood = (f.at(0), f.at(f.L), w.at(u + half + .05), w.at(u - half - .05))
    h.gable(*hood, base, rise, over=(.25, .25), rake=(.18, 0.0), t=.1, mat="slate", edge=paint, under=wood)
    g = w.part(u - half - .05, u + half + .05).out(D - .08)
    for x in (g, K.Wall(g.b, g.a)):                             # seen from inside the porch as well
        sheet(mesh, tone("stucco", (208, 198, 176)), x, base, 999.0, (), peak(g.L, rise, base))
    s = rise / (f.L / 2)
    rake_boards(m, f, [(-.25, base - .25 * s), (f.L / 2, base + rise), (f.L + .25, base - .25 * s)], .23, depth=.16, thick=.04, mat=paint)
    for x in (f.L * .3, f.L * .5, f.L * .7):
        g.box(m, wood, x - .05, x + .05, base, base + rise - .2 - abs(x - f.L / 2) * s, 0, .03, "flr")
    lamp(m, ctx, w, u + .78, Y + 1.85)
    K.numerals(m, w.out(D - .06), u, top + .1, "141", h=.13, mat="kit_brass", o=.012)
    K.letter_boxes(m, w, u - .89, Y + 1.25, 1, 1, "kit_black", cell=(.24, .3))
    K.bell_push(m, w.out(RUBBLE_D), u + .74, Y + 1.15)


# ---- 150 Mountfort Street ----------------------------------------------------------------------------
# A prefabricated modern house of 1956: a low storey with rooms in the roof under one wide gable, deep eaves,
# posts and beams on a four-foot module, and in the middle of every side a bank of windows and doors from floor
# to ceiling (National Register nomination). The cladding is not surveyed: upright boards.

BAY = 1.22


def koch(mesh, v, ctx, exclude, rng):
    h = House(mesh, v, ctx, exclude, [-.2, 4.1])
    ws, R = h.walls, h.ring
    boards, beam, roof = tone("wood", (124, 110, 92)), "gw_beam_paint", v.roof_mat or "slate"
    X = ((R[0][0] - R[1][0]) / ws[0].L, (R[0][1] - R[1][1]) / ws[0].L)
    at = lambda x, y: (R[0][0] + X[0] * x - X[1] * y, R[0][1] + X[1] * x + X[0] * y)
    eave, ridge, over = 4.1, -6.845, .9
    H = lambda y: eave - y if y > ridge else eave + (y + 13.69)          # height of the roof over the plan line y
    top = 2.55
    m, far, key = mesh.close, mesh.detail, v.key
    banks = {0: (8.56 - 2.5 * BAY, 5), 1: (3.45 - BAY, 2), 2: (4.05 - 1.5 * BAY, 3), 4: (4.51 - 1.5 * BAY, 3), 5: (6.85 - 2 * BAY, 4)}
    slots = {0: (.95, 2.75, 14.4, 16.2), 5: (1.05, 2.7, 11.0, 12.65), 1: (6.6,), 4: (1.0, 8.05), 3: (1.4, 4.8), 2: (.95, 7.15)}
    door_bay, glass, wide = 3, [], []
    for i, (u0, n) in banks.items():                       # one room behind a whole bank, its posts before the glass
        r = h.window(i, u0 + n * BAY / 2, n * BAY - .09, .08, top, "sheet", None)
        wide.append((i, r))
        glass += [(i, part(r, u0 + k * BAY + .045, u0 + (k + 1) * BAY - .045)) for k in range(n) if (i, k) != (0, door_bay)]
    for i, us in slots.items():
        for u in us:
            glass.append((i, h.window(i, u, .6, .3, top, "sheet", 0)))
    h.raise_walls([boards])
    for i, r in wide:
        h.light(ws[i], [r], 0, f"bank{i}", one=True)
    # the gables: boards with glass up to the roof in the middle, over the bank below
    rake = {5: lambda u: H(-13.69 + u), 1: lambda u: H(-u), 3: lambda u: H(-7.52 - u), 2: lambda u: H(-7.52)}
    bends = {5: [6.845], 1: [6.845], 3: [], 2: []}
    upper = []
    for i, f in rake.items():
        w = ws[i]
        line = lambda u, f=f: f(u)
        line.at = bends[i]
        holes = []
        if i in banks:
            u0, n = banks[i]
            cap, low, mid = (.55 if i != 2 else 1.45), 4.45, (6.75 if i != 1 else 5.6)
            bays = [(u0 + k * BAY + .045, u0 + (k + 1) * BAY - .045) for k in range(n)]
            all_ = K.Rect(bays[0][0], bays[-1][1], low, max(max(f(a), f(b)) for a, b in bays) - cap)
            row = pane(h.mesh, w, all_.u0, all_.u1, low, mid, "sheet", of=all_)      # one room again, lit as one
            lit = [K.Rect(row.u0, row.u1, low, mid)]
            for a, b in bays:
                y0, y1 = mid + .1, min(f(a), f(b)) - cap
                sl = None if i == 2 else (f(a) - cap, f(b) - cap)
                r = pane(h.mesh, w, a, b, y0, max(sl) if sl else y1, "sheet", sl, of=all_)
                upper += [(w, part(row, a, b), low, mid, None), (w, r, y0, y1, sl)]
                lit.append(K.Rect(r.u0, r.u1, y0, y1 - .02))
            holes = [(all_.u0, all_.u1, low, mid, mid)] + [(a, b, mid + .1, f(a) - cap, f(b) - cap) for a, b in bays]
            h.light(w, lit, 1, "upper", 1, one=True)
        gable_sheet(mesh, boards, w, eave, line, holes)
    # one roof over it all, 0.9 m out on every side, with a level soffit under its two eaves
    E, Wt, S, N = .02 + over, -17.12 - over, -13.69 - over, over
    t = .17
    p = lambda x, y: (*at(x, y), H(y))
    look = {"t": t, "edge": "gw_trim_paint", "under": "gw_soffit_paint"}
    h.plate(roof, [p(E, N), p(Wt, N), p(Wt, ridge), p(E, ridge)], open=(0, 1, 3), **look)
    notch = -9.02 - over
    h.plate(roof, [p(Wt, -7.52 - over), p(notch, -7.52 - over), p(notch, ridge), p(Wt, ridge)], open=(0, 3), **look)
    h.plate(roof, [p(notch, S), p(E, S), p(E, ridge), p(notch, ridge)], open=(0, 1, 3), **look)
    ends = ((0, N, -over, 17.14 + over), (4, S, -over, 9.03 + over), (2, -7.52 - over, -over, 8.1))
    for i, y, u0, u1 in ends:
        z = H(y) - t
        ws[i].face(mesh, "gw_soffit_paint", [(u0, z, over), (u0, z, 0), (u1, z, 0), (u1, z, over)])
        n = round((ws[i].L - .1) / (2 * BAY))
        for k in range(n + 1):                             # the roof beams' ends, over the posts
            u = .05 + (ws[i].L - .1) * k / n
            ws[i].box(m, beam, u - .045, u + .045, z - .24, z, 0, over - .14, "flrb")
        K.sweep(m, ws[i].part(u0, u1).out(over), [(0, 0), (.02, 0), (.02, .035), (0, .05)], "kit_lead", H(y) - .045)      # the drip edge
    for i, y, u0, u1 in ends:                              # courses of slate, each lapping the one below
        K.slate_rows(m, ws[i].out(over), H(y), H(ridge), abs(ridge - y), course=.19, u0=u0 + .015, u1=u1 - .015 if i != 2 else 8.0, effort=1)
    K.ridge_cap(m, (*at(E, ridge), H(ridge)), (*at(Wt, ridge), H(ridge)), "kit_lead", .16, (1.0, 1.0), effort=2)
    for x, y in ((-5.2, -3.1), (-12.4, -4.6)):             # plumbing vents, and a small metal flue
        K.vent_stack(m, at(x, y), H(y) - .05, .5, effort=2)
    fx, fy = -7.4, -5.2
    K.lathe(mesh, K.at_point(at(fx, fy), tops=True), (0, H(fy) - .3, 0), [(.12, 0), (.12, 1.7)], "kit_steel", sides=8, back=True, caps=False)
    K.lathe(m, K.at_point(at(fx, fy), tops=True), (0, H(fy) - .02, 0), [(.3, 0), (.14, .22), (.125, .22), (.125, 1.42), (.2, 1.44), (.2, 1.5), (.03, 1.62), (0, 1.62)], "kit_steel", sides=10, back=True)
    for i, y, u0, u1 in ends[:2]:                          # gutters on the two long eaves, their pipes led back to the corner under the soffit
        g, z = ws[i].part(u0 + .05, u1 - .05), H(y) - .05
        K.gutter(m, g, z, "kit_bronze", .13, out=over + .02, kind="half")
        for u in (.16, ws[i].L - .16):
            K.tube(m, ws[i], [(u, z - .12, over + .08), (u, z - .22, over + .06), (u, z - .5, .1), (u, z - .62, .06), (u, .16, .06), (u, .08, .2)], K.round_section(.035, 6), "kit_bronze", caps=False)
            for y_ in (.6, 2.2):
                ws[i].box(m, "kit_bronze", u - .05, u + .05, y_, y_ + .03, 0, .1, "flrtb")
    koch_wood(h, v, ctx, banks, door_bay, top, glass, upper, rake)
    h.done([0], eave)
    return H(ridge)


def gable_sheet(mesh, mat, w, y, line, holes):
    """The boards of a gable round its glass: holes are (u0, u1, foot, top at u0, top at u1)."""
    us = sorted({0.0, w.L, *line.at, *(u for q in holes for u in q[:2])})
    for a, b in zip(us, us[1:]):
        if b - a < 1e-4:
            continue
        foot = (y, y)
        for u0, u1, low, t0, t1 in sorted((q for q in holes if q[0] < (a + b) / 2 < q[1]), key=lambda q: q[2]) + [(0, 1, None, 0, 0)]:
            top = (line(a), line(b)) if low is None else (low, low)
            mesh.face(mat, [w.P(a, foot[0]), w.P(b, foot[1]), w.P(b, top[1]), w.P(a, top[0])])
            foot = tuple(t0 + (t1 - t0) * (u - u0) / (u1 - u0) for u in (a, b))


def koch_wood(h, v, ctx, banks, door_bay, top, glass, upper, rake):
    """Posts, rails, panes, the door in the north bank, and what little hangs on the walls."""
    mesh, ws, key = h.mesh, h.walls, v.key
    m, far, beam, paint = mesh.close, mesh.detail, "gw_beam_paint", "gw_trim_paint"
    for i, r in glass:
        w = ws[i]
        wide = r.w > .8
        K.fixed(m, w, r, "kit_bronze", us=[], ys=[(.75 - r.y0) / r.h] if wide else [], bar=.045, proud=.04, effort=2)
        if not wide:                                       # a narrow light in plain boards
            q = r.opening.grow(.02)
            for a, b, y0, y1 in ((q.u0 - .07, q.u0, q.y0 - .07, q.y1 + .07), (q.u1, q.u1 + .07, q.y0 - .07, q.y1 + .07), (q.u0, q.u1, q.y1, q.y1 + .07), (q.u0, q.u1, q.y0 - .07, q.y0)):
                w.box(m, beam, a, b, y0, y1, 0, .035)
    # one bay of every bank slides: a heavier frame in front of its pane, a screen, a handle and the track
    for i, (u0, n) in banks.items():
        if i == 0:
            continue
        w, k = ws[i], 1 if n > 2 else 0
        a, b = u0 + k * BAY + .05, u0 + (k + 1) * BAY - .05
        for x0, x1, y0, y1 in ((a, a + .065, .1, top - .02), (b - .065, b, .1, top - .02), (a + .065, b - .065, .1, .2), (a + .065, b - .065, top - .1, top - .02), (a + .065, b - .065, .98, 1.02)):
            w.box(m, "kit_bronze", x0, x1, y0, y1, .02, .066, "flrtb")
        w.box(m, "kit_alum", a - .02, min(b + BAY, u0 + n * BAY - .05), .06, .1, 0, .09, "flrt")
        K.pull(m, w, a + .032, .95, 1.2, .066, "kit_steel", effort=2)
        w.box(m, "gw_gravel", a - .15, b + .15, -.05, .05, 0, .28, "flrt")
    for i, (u0, n) in banks.items():
        w, u1 = ws[i], u0 + n * BAY
        for k in range(n + 1):
            u = u0 + k * BAY
            tall = rake[i](u) - .2 if i in rake else top + .24
            if i == 2:
                tall = 9.0
            w.box(m, beam, u - .045, u + .045, 0, min(tall, 9.0) if i == 2 else tall, 0, .09, "flr")
            w.rect(far, beam, u - .045, u + .045, 0, tall, .06)
        w.box(m, beam, u0 - .3, u1 + .3, top, top + .24, 0, .07, "flrtb")
        w.rect(far, beam, u0 - .3, u1 + .3, top, top + .24, .045)
        w.box(m, "gw_gravel", u0 - .045, u1 + .045, -.05, .08, 0, .05, "flrt")
        if i in rake:                                     # the floor beam between the two storeys of glass
            w.rect(far, beam, 0, w.L, 3.94, 4.18, .05)
            mid = 6.75 if i != 1 else 5.6
            w.box(m, beam, u0, u1, mid, mid + .1, 0, .06, "fb")
    for line, closed in K.runs([ws[i] for i in (1, 2, 3, 5)]):
        K.sweep(m, line, [(0, 0), (.08, 0), (.08, .24), (0, .24)], beam, 3.94, closed=closed)
    ws[3].rect(far, beam, 0, ws[3].L, 3.94, 4.18, .05)
    for w, r, y0, y1, sl in upper:
        if sl is None:
            K.fixed(m, w, r, "kit_bronze", us=[], ys=[], bar=.045, proud=.04, effort=2 if y0 < 5 else 1)
        else:                                             # a pane that ends under the slope
            a, b = r.u0 - .03, r.u1 + .03
            for q in ([(a, y0), (a + .045, y0), (a + .045, sl[0]), (a, sl[0])], [(b - .045, y0), (b, y0), (b, sl[1]), (b - .045, sl[1])], [(a, y0), (b, y0), (b, y0 + .045), (a, y0 + .045)],
                      [(a, sl[0] - .06), (b, sl[1] - .06), (b, sl[1]), (a, sl[0])]):
                w.slab(m, "kit_bronze", q, 0, .04)
    for i, f in rake.items():                              # the ridge beam and the rafters that carry the gables' eaves
        w = ws[i]
        for u in [6.845] if i in (1, 5) else []:
            w.box(m, beam, u - .07, u + .07, f(u) - .5, f(u) - .2, 0, .78, "flrb")
        for u in ((2.4, 4.6, 9.1, 11.3) if i == 5 else (2.3, 4.6) if i == 1 else (3.0,) if i == 3 else ()):
            w.box(m, beam, u - .045, u + .045, f(u) - .5, f(u) - .26, 0, .74, "flrb")
    # corners and the foot of the boards
    n = len(ws)
    for i in range(n):
        p, w = ws[i - 1], ws[i]
        if p.eu[0] * w.eu[1] - p.eu[1] * w.eu[0] > .3:
            K.corner_board(m, (p.a, w.a, w.b), .1, 3.0, .1, .03, beam)
    skirt(m, ws, {i: [(u0 - .05, u0 + k * BAY + .05)] for i, (u0, k) in banks.items()}, [(.02, 0), (.035, .02), (.035, .12), (0, .15)], "gw_gravel")
    # the door: one flush leaf in its bay of the bank, the next pane its sidelight
    w, u0 = ws[0], banks[0][0] + door_bay * BAY
    u = u0 + BAY / 2
    q = glass_door(mesh, ctx, w, u, .06, .98, style="flush", mat="kit_door_red", frame_mat=beam, jamb=.07, transom=.2, handle="lever", metal="kit_steel", hinged=False)
    G.door_note(v, h.info[0], w.at(u), .49, 0.0, 2.2, "small")
    w.box(m, "gw_gravel", u - .75, u + .75, -.05, .05, 0, .28, "flrt")
    K.numerals(m, w, u0 + BAY + .3, top + .12, "150", h=.13, mat="kit_plate", o=.075)
    at = u
    w.box(m, "kit_black", at - .13, at + .13, top + .17, top + .2, .07, .2, "flrtb")
    w.box(m, "kit_lamp", at - .115, at + .115, top + .06, top + .17, .07, .185, "flrb")
    K.glow(ctx, w, K.Rect(at - .11, at + .11, top + .065, top + .165), o=.19)
    room = Room(ws[3], h.open[3])
    services(m, ctx, key, room, ("meter", "conduit", "tap"), "w")
    services(m, ctx, key, Room(ws[5], h.open[5] + [K.Rect(banks[5][0], banks[5][0] + 4 * BAY, 0, 9)]), ("dryer", "tap"), "e")
    services(m, ctx, key, Room(ws[4], h.open[4]), ("gas",), "s")
    # battens over the joints of the boards
    for i, w in enumerate(ws):
        gaps = [(q.u0 - .09, q.u1 + .09) for q in h.open[i]] + ([(banks[i][0] - .32, banks[i][0] + banks[i][1] * BAY + .32)] if i in banks else [])
        n = round(w.L / .406)
        for k in range(1, n):
            z = w.L * k / n
            if not any(a < z < b for a, b in gaps):
                w.box(m, tone("wood", (124, 110, 92)), z - .02, z + .02, .16, 3.93, 0, .016, "flr")


# ---- the shops round the corner of Beacon and Buswell ----------------------------------------------
# One storey, mapped as retail and nothing more: five plain shops along a curved front, plate glass between brick
# piers, a painted fascia with an empty panel over each. No names, and no source for how many there are.

SHOP_DOORS = ((0, 0, 0, 3.6, 1.0), (1, 1, 1, 2.86, .95), (2, 6, 4, None, .95), (7, 20, 14, None, .95), (21, 21, 21, 2.6, 1.0))   # first edge, last, the door's, its place, its width
FASCIAS = ("kit_door_blue", "kit_cream", "kit_black", "kit_green", "kit_door_red")


def shops(mesh, v, ctx, exclude, rng):
    h = House(mesh, v, ctx, exclude, [-.2, 4.1])
    ws, eave, brick = h.walls, 4.1, "wall_brick"
    m, far, key = mesh.close, mesh.detail, v.key
    foot, head, band = .45, 3.0, (3.04, 3.6)
    for k, (first, last, at, u, width) in enumerate(SHOP_DOORS):
        run = ws[first:last + 1]
        starts = [sum(w.L for w in run[:i]) for i in range(len(run) + 1)]
        total, paint = starts[-1], FASCIAS[k]
        ends = (.42 if first else .5, total - (.5 if last == 21 else .42))
        dw = ws[at]
        u = dw.L / 2 if u is None else u
        frame = K.pick(key, "frame", "kit_alum", "kit_bronze") if k in (0, 1, 4) else ("kit_bronze" if k == 3 else "kit_white")
        style = "half" if k == 2 else "alum"
        half = min(width / 2 + .1, dw.L / 2 - .02)
        s = starts[at - first] + u
        door = (s - half, s + half)
        glass, lit = [], []
        rooms = round_room(key, run, *ends, .12, head, 1 if k == 2 else 0) if len(run) > 1 else None
        for i, w in enumerate(run):
            holes = []
            a0, a1 = max(0.0, ends[0] - starts[i]), min(w.L, ends[1] - starts[i])
            n = max(1, round((a1 - a0) / 1.5))
            bars = [a0 + (a1 - a0) * j / n for j in range(1, n)]              # where K.storefront_run() stands them
            whole = rooms[i] if rooms else K.Rect(a0, a1, .12, head)          # from the shop's floor, for the door's glass too
            for a, b in w.spans([(door[0] - starts[i], door[1] - starts[i])], a0, a1, .2):
                # one sheet of glass a wall, so that one shop is seen through all of it; the bars stand before it
                r = pane(h.mesh, w, a, b, foot, head, "shop", of=whole)
                lit.append((w, r))
                cuts = [a] + [z for z in bars if a + .01 < z < b - .01] + [b]
                glass += [(w, part(r, p, q)) for p, q in zip(cuts, cuts[1:])]
                holes.append(K.Rect(a, b, foot, head))
                for z in (min(max(z, .025), w.L - .025) for z in cuts):      # the bars again for the distance
                    w.rect(far, frame, z - .025, z + .025, foot, head, .06)
                w.rect(far, frame, a, b, 2.475, 2.525, .055)
            low = []
            if w is dw:                                     # its door stands in glass as well, between two posts
                a, b = (0.0 if u - half < .2 else u - half), (w.L if w.L - u - half < .2 else u + half)
                r = pane(mesh, w.out(.004), u - width / 2 - .03, u + width / 2 + .03, .12, head, "shop", of=whole)
                lit.append((w, r if style == "alum" else K.Rect(u - width / 2 + .015, u + width / 2 - .015, 1.07, head)))      # a half-glazed leaf: no light on its panels
                mesh.wall(paint if k in (2, 3) else frame, w.at(a), w.at(b), -.2, head)
                holes.append(K.Rect(a, b, foot, head))
                low.append(K.Rect(a, b, -.2, foot))
            sheet(mesh, brick, w, foot, eave, holes)
            sheet(mesh, "blk_granite", w, -.2, foot, low)
        for w in run:
            h.light(w, [r for x, r in lit if x is w], 0, f"shop{k}", one=True)
        line = K.along(run, *ends)
        K.sweep(mesh, line, [(.05, 0), (.05, foot)], paint if k in (2, 3) else "blk_granite", 0.0, ends=False)
        K.storefront_run(m, line, 0.0, head + .02, mat=frame, pitch=1.5, transom=2.5, bulkhead=foot, base=paint if k in (2, 3) else "blk_granite", glass=None,
                         gaps=[(door[0] - ends[0], door[1] - ends[0])], effort=2)
        if k in (2, 3):                                     # a panel under every light
            for w, r in glass:
                if r.w > .5:
                    w.box(m, paint, r.u0 + .14, r.u1 - .14, .1, .34, .05, .068, "flrt")
        # the fascia with its cornice, and an empty panel over the door
        K.sweep(mesh, line, [(.0, band[0]), (.07, band[0]), (.07, band[1]), (0, band[1])], paint, 0.0)
        K.sweep(m, line, [(.07, 0), (.1, .02), (.13, .05), (.13, .08), (0, .1)], frame if k in (0, 1, 4) else paint, band[1] - .02)
        K.sweep(m, line, [(.07, .0), (.09, .0), (.09, .035), (.07, .05)], paint, band[0])
        w = next(x for x in sorted(run, key=lambda x: -x.L))
        wide = min(3.2, w.L * .55)
        c = w.L / 2 if w is not dw or w.L > 5 else u
        K.sign_panel(m, w, K.Rect(c - wide / 2, c + wide / 2, band[0] + .09, band[1] - .09), mat="kit_black" if k == 1 else "kit_plate" if k == 2 else "kit_cream", rim="kit_brass" if k in (2, 3) else "kit_bronze", d=.1)
        shop_door(h, v, ctx, k, dw, at, u, width, frame, style, head)
        if k in (1, 4):
            for t in (.2, .5, .8):
                K.gooseneck(m, w, w.L * t, 3.72, reach=.62, mat="kit_black")
                K.glow(ctx, w, K.Rect(w.L * t - .08, w.L * t + .08, 3.42, 3.5), o=.62, on=16.3, off=26.0)
        elif k in (0, 3):                                    # a strip light under a hood along the panel
            mid = starts[run.index(w)] + w.L / 2
            for c in ([mid] if k == 0 else [mid * .14, mid * .43, mid * .72, mid]):
                K.sweep(m, K.along(run, c - 1.3, c + 1.3), [(.02, 0), (.2, 0), (.2, .06), (.02, .06)], "kit_black", band[1] + .1)
                line = K.along(run, c - 1.25, c + 1.25)       # neutral: the game takes such a strip for a lamp and never leaves one dark
                for x in (K.Wall(p, q) for p, q in zip(line, line[1:])):
                    K.glow(ctx, x, K.Rect(0, x.L, band[1] + .085, band[1] + .1), o=.12, mat="lit_neutral", on=16.3, off=26.0)
    # the awning of the round shop, over the pavement above head height
    w = ws[20]
    K.awning(mesh, w, .25, w.L - .55, 3.02, proj=1.05, drop=.55, valance=.2, mat="kit_canvas", scallops=0, ribs=3)
    shops_rear(h, v, ctx, brick)
    shops_piers(h, v)
    v.blk_off = True                                       # its frieze in one piece round the curve, not by the generic code
    G.build_flat_top(mesh, v, [h.ring], eave, h.info, rng)
    v.blk_off = False
    for line, closed in K.runs([w for w, edge in zip(ws, v.edges[0]) if not edge[2]]):
        frieze(mesh, line, closed, K.roofline(v))
    crown(m, K.along(ws[:22], .02, sum(w.L for w in ws[:22]) - .02), False, K.roofline(v), pitch=.7)
    if v.mech:
        G.add_mech(mesh, v, v.rings, eave, rng)
    G.building_clutter_generic(mesh, v, eave)
    shops_roof(far, ws, eave)
    top = eave + v.parapet
    h.done([0, 1, 21, 20, 14, 4], top)
    return top


def shops_roof(dm, ws, y):
    """What stands on the flat roof behind the parapet: three packaged air units on curbs, a hatch and the plumbing
    vents, as on any row of shops. Neither their number nor their places are surveyed."""
    for (x, z), w, hw in (((127.5, -270.5), ws[1], .75), ((135.0, -262.0), ws[10], .95), ((136.8, -249.5), ws[20], .75)):
        c, eu = (x, z), w.eu
        dm.box("roof_dark", c, eu, hw - .06, .42, y, y + .2)
        dm.box("mech", c, eu, hw, .5, y + .2, y + 1.1)
        dm.box("blk_vent", (x + eu[0] * hw * .4, z + eu[1] * hw * .4), eu, .3, .3, y + 1.1, y + 1.22)      # the fan
        dm.box("blk_vent", (x - eu[0] * hw * .5, z - eu[1] * hw * .5), eu, .22, .56, y + .35, y + .95)     # its grilles, both sides
    G.building_clutter_hatch(dm, (130.5, -246.0), ws[21].eu, y)
    for x, z, high in ((120.6, -270.2, .6), (132.0, -271.6, .8), (137.6, -266.4, .6), (129.6, -256.0, .9), (138.6, -246.2, .6)):
        G.building_clutter_vent(dm, (x, z), ws[0].eu, y, high)


def shop_door(h, v, ctx, k, w, i, u, width, frame, style, head):
    """A glazed shop door with a light over it, its handle, closer, kick plate and a letter slot."""
    m, far = h.mesh.close, h.mesh.detail
    q = glass_door(h.mesh, ctx, w, u, .02, width, 2.2, style=style, behind=None, mat=frame if style == "alum" else "kit_oak", frame_mat=frame, transom=head - 2.32, handle="pull" if style == "alum" else "lever",
               metal="kit_steel" if frame != "kit_bronze" else "kit_brass", hinged=True, kick=True, closed_by=True, slot=k in (2, 4), hand="l" if k % 2 else "r")
    G.door_note(v, h.info[i], w.at(u), width / 2, 0.0, 2.2, "small")
    w.box(m, "blk_granite", max(0.0, q.u0 - .05), min(w.L, q.u1 + .05), -.05, .02, 0, .16, "ft")


def shops_piers(h, v):
    """Brick piers between the shops, a little in front of the wall, with a stone foot and a cap."""
    m, ws = h.mesh.close, h.walls
    for i in (0, 1, 6, 20):                                  # one pier bent round the angle between two shops
        L = ws[i].L
        for x, mat, y0, y1, d in ((0, "wall_brick", .46, 3.0, .055), (.015, "blk_granite", 0, .46, .085), (.02, "trim_stone", 3.0, 3.58, .1), (.035, "trim_stone", 3.58, 3.66, .15)):
            K.sweep(m, K.along(ws[i:i + 2], L - .38 - x, L + .38 + x), [(0, y0), (d, y0), (d, y1), (0, y1)], mat)
    for i, u0, u1 in ((0, .02, .46), (21, ws[21].L - .46, ws[21].L - .02)):
        w = ws[i]
        w.box(m, "wall_brick", u0, u1, .46, 3.0, 0, .055, "flr")
        w.box(m, "blk_granite", u0 - .015, u1 + .015, 0, .46, 0, .085, "flrt")
        w.box(m, "trim_stone", u0 - .02, u1 + .02, 3.0, 3.66, 0, .1, "flrtb")
        w.box(m, "trim_stone", u0 - .035, u1 + .035, 3.58, 3.66, 0, .15, "flrtb")


def shops_rear(h, v, ctx, brick):
    """The back: a steel door for every shop, small barred windows, meters, vents and rain pipes."""
    mesh, ws, key = h.mesh, h.walls, v.key
    m, far = mesh.close, mesh.detail
    doors = {22: (3.2, 13.4), 23: (4.6,), 26: (3.0,), 27: (5.6,)}
    windows = {22: (1.3, 6.2, 8.6, 11.2, 16.0), 23: (1.6, 7.6), 24: (2.1,), 26: (1.1, 5.2), 27: (1.5, 3.4)}
    gaps = {}
    for i, us in windows.items():
        for u in us:
            h.window(i, u, 1.05, 1.55, 2.95, "two", 0)
    for i in range(22, len(ws)):
        w = ws[i]
        sheet(mesh, brick, w, -.2, 4.1, h.open[i])
        h.light(w, [r for r, _, _ in h.panes[i]], 0, i, .4)
        for r, _, _ in h.panes[i]:
            K.window(m, w, r, "hung", mat="kit_white", head_kind="flat", sill_h=.09, head_h=.22, head_d=.03, effort=2, far=far)
            if (i + int(r.u0)) % 2:
                K.window_bars(m, w, r.opening)
        room = Room(w, h.open[i])
        for n, u in enumerate(doors.get(i, ())):
            q = K.door(m, w, u, .1, width=.95, style="flush" if n else "vision", mat=K.pick(key, f"rear{i}{n}", "kit_grey", "kit_green", "kit_bronze", "kit_door_red"), frame_mat="kit_grey",
                       handle="lever", metal="kit_steel", kick=True, closed_by=True, far=far)
            w.box(mesh, "blk_granite", u - .75, u + .75, -.2, .1, 0, .55, "flrt")
            K.flashing(m, w.part(q.u0 - .1, q.u1 + .1), q.y1 + .02, .07, "kit_steel")
            K.wall_pack(m, w, u, q.y1 + .5)
            K.glow(ctx, w, K.Rect(u - .1, u + .1, q.y1 + .4, q.y1 + .5), o=.14, mat="lit_cool", on=17.0, off=30.8)
            room.block(q.u0 - .2, q.u1 + .2, 0, 3.1)
            gaps.setdefault(i - 22, []).append((q.u0 - .01, q.u1 + .01))
        items = {22: ("pipe", "pipe2", "meter", "gas", "hood", "louvre", "conduit", "camera"), 23: ("pipe", "meter", "tap", "louvre"), 24: ("gas",), 26: ("pipe", "hood", "meter"), 27: ("gas", "louvre", "conduit", "pipe")}
        services(m, ctx, key, room, items.get(i, ()), str(i), 3.5, over=[(-.2, .33, .05)])
    skirt(m, [w for i, w in enumerate(ws) if i > 21 and not v.edges[0][i][2]], gaps, [(.05, -.2), (.05, .28), (0, .33)], "blk_granite")


# ---- the wooden boathouse on the river --------------------------------------------------------------
# 1940, small, of wood; "basically a shack" to its own sailors (the university's paper, 2001). Its door is where
# the mapped footpath ends: in the middle of the east end.

DOOR_WALL = {BOATS: (.95, -.31)}                 # the way the wall with the door looks (east, north)


def door_wall(v, info, first):
    """The wall that a building's street door goes in, where the map says better than the streets do."""
    d = DOOR_WALL.get(v.key)
    return first if d is None else max(info, key=lambda e: e["n"][0] * d[0] + e["n"][1] * d[1])


def boards(m, s, u0, u1, y0, y1, o=.004):
    """Storey.masonry() from the middle of the plain strip only: beside painted shutters its edges are green."""
    strip = K._clear_strip(s.band)
    if not strip or y1 - y0 < .004:
        return
    a, b = strip[0] / G.TEX_W, strip[1] / G.TEX_W
    a, b = a + (b - a) * .3, b - (b - a) * .3
    va, vb = (s.uv[2] + (s.uv[3] - s.uv[2]) * (y - s.y0) / (s.y1 - s.y0) for y in (y0, y1))
    m.face(s.mat, [s.w.P(u0, y0, o), s.w.P(u1, y0, o), s.w.P(u1, y1, o), s.w.P(u0, y1, o)], [(a, va), (b, va), (b, vb), (a, vb)])


def boathouse(mesh, b, ctx, vols, top):
    m, far, v = mesh.close, mesh.detail, vols[0]
    K.take(mesh, ctx, lambda mat, pts: mat == "roof_copper", "main", lambda to, mat, pts, uvs: to.face(tone("slate", GREEN_SLATE), pts))
    faces = K.street_faces(K.painted(mesh, ctx), ctx, b)
    front, u = facing(faces, v.door_at[0])
    K.clear_windows(mesh, ctx, faces)
    K.clear_bands(mesh, ctx, faces, -1, 1.2, least=.2)
    w, paint, green = front.w, "kit_white", "kit_green"
    K.clear_box(mesh, ctx, w, K.Rect(max(.1, u - 1.7), min(w.L - .1, u + 1.7), -.3, 3.6))
    r = K.rng(b, "boats")
    for f in faces:
        for q in f.storeys[0].windows:
            ajar = .18 if r.random() < .12 else 0.0
            K.window(m, f.w, q, "hung", sill_mat=paint, sill_h=.05, sill_d=.07, head_kind="flat", head_mat=paint, head_h=.1, head_d=.035, effort=2, up=ajar)
            K.shutters(m, f.w, q, mat=green, dogs=True, effort=2)
            op, x = q.opening, q.opening.w / 2 + .22          # the painted pair is taller: boards over its ends
            for y0, y1 in ((op.y1 - .02, op.y1 + .2), (op.y0 - .2, op.y0 + .03)):
                for u0, u1 in ((op.u0 - x, op.u0 - .02), (op.u1 + .02, op.u1 + x)):
                    boards(far, q.storey, u0, u1, y0, y1)
    # the door: upright boards on three strap hinges, a hasp, a lamp in a cage
    y, half = .12, .5
    w.box(mesh, tone("wood", (128, 122, 112)), u - .95, u + .95, -.2, .1, 0, 1.0, "flrt")
    q = K.door(m, w, u, y, width=1.0, height=2.1, style="flush", mat=green, frame_mat=paint, handle=None, hinged=False, metal="kit_iron", far=far)
    for k in range(1, 7):
        x = u - half + k * 2 * half / 7
        w.rect(m, "kit_black", x - .005, x + .005, y + .02, y + 2.08, .0415)
    for z in (y + .3, y + 1.05, y + 1.8):
        K.strap_hinge(m, w, u - half + .01, z, 1, .62, .042)
    w.box(m, "kit_steel", u + half - .2, u + half + .05, y + .98, y + 1.04, .04, .052)
    w.box(m, "kit_brass", u + half - .1, u + half - .04, y + .89, y + .985, .05, .085)
    K.pull(m, w, u + half - .13, y + 1.12, y + 1.36, .04, "kit_iron")
    K.door_case(m, w, q, "plain", paint, width=.11, d=.035)
    lamp_y = q.y1 + .42
    K.lathe(m, w, (u, lamp_y, 0), [(.1, 0), (.1, .03), (.07, .035), (.07, .1), (.05, .14), (0, .155)], "kit_lamp", axis="o", sides=10)
    for a in (0, math.pi / 2):
        c, s = math.cos(a), math.sin(a)
        pts = [(u + c * t, lamp_y + s * t, o) for t, o in ((-.1, .02), (-.09, .12), (-.05, .17), (.05, .17), (.09, .12), (.1, .02))]
        K.tube(m, w, pts, K.round_section(.006, 4), "kit_iron", caps=False)
    K.glow(ctx, w, K.Rect(u - .06, u + .06, lamp_y - .06, lamp_y + .06), o=.18)
    w.box(m, paint, u - .24, u + .24, lamp_y + .22, lamp_y + .46, 0, .02)
    K.numerals(m, w.out(.02), u, lamp_y + .34, "347", h=.13, mat="kit_black", o=.004)
    # corner boards, a board at the foot, gutters and pipes under the eave
    ring = [f.w for f in sorted(faces, key=lambda f: math.atan2(f.w.n[1], f.w.n[0]))]
    eave = faces[0].ys[-1]
    for i, x in enumerate(ring):
        p = ring[i - 1]
        if math.dist(p.b, x.a) < .1:
            K.corner_board(m, (p.a, x.a, x.b), .02, eave - .36, .12, .03, paint)
    skirt(m, ring, {ring.index(w): [(q.u0 - .11, q.u1 + .11)]}, [(.03, 0), (.03, .2), (.055, .22), (.055, .25), (0, .27)], paint)
    for line, closed in K.runs(ring):                          # K.gutter(kind="half") as one ring, mitred at the hips
        K.sweep(m, line, K._arc(.06, 0, .06, .06, -180, 0, 6) + [(.128, 0), (.12, .012)], paint, eave - .02, .25, closed=closed)
    for x in ring:
        n = max(1, round(x.L / 1.2))
        for k in range(n + 1):                                # rafter ends below the soffit
            z = .3 + (x.L - .6) * k / n
            x.box(m, paint, z - .03, z + .03, eave - .47, eave - .35, 0, .22, "flrb")
    long = [x for x in ring if x.L > 20]
    for x in long:
        for z in (.18, x.L - .18):
            K.downspout(m, x, z, eave - .3, foot=.05, over=[], hopper=False, mat=paint, effort=2)
    # rolls of sheet metal on the ridge and the hips
    hips(mesh, v, eave, top)
    for x in long:
        f = next(f for f in faces if f.w is x)
        room = Room(x, [K.Rect(z.u0 - .7, z.u1 + .7, z.y0, z.y1) for _, z in f.windows()])
        services(m, ctx, b, room, ("tap", "pack", "conduit") if x is long[0] else ("meter", "tap", "pack", "louvre"), f"river{long.index(x)}", eave - .5)
    # after dark: somebody is in the room behind the door, which reaches some way along both sides
    for f in faces:
        for q in f.storeys[0].windows:
            x, _, z = f.w.P(q.u, 0)
            if (w.a[0] - x) * w.n[0] + (w.a[1] + z) * w.n[1] < 9.0:
                K.clear_lit(ctx, f.w, q)
                tries = [(K.Rect(q.u0 + i, q.u1 - j, q.y0 + k, q.y1), mat) for mat in ("lit_warm", "lit_neutral") for k in (0, .02, .04) for i in (0, .015, .03) for j in (0, .015, .03)]
                r, mat = next((t for t in tries if lights_up(f.w, *t)), (q, "lit_warm"))
                K.glow(ctx, f.w, r, o=.01, mat=mat, on=16.6, off=22.0)


def hips(mesh, v, eave, top):
    """Lead rolls on the hips and the ridge of pitched_top()'s hipped roof."""
    ring = G.offset_ring_var(v.rings[0], [G.wall_out(v.top)] * len(v.rings[0]))
    c, eu, ev, hu, hv = G.obb(ring)
    at = lambda a, b: (c[0] + eu[0] * a + ev[0] * b, c[1] + eu[1] * a + ev[1] * b)
    k = hu - hv
    ends = [(*at(-k, 0), top), (*at(k, 0), top)]
    slope = (top - eave) / hv
    K.ridge_cap(mesh.close, ends[0], ends[1], "kit_lead", .16, (slope, slope), effort=2)
    for p, s in zip(ends, (-1, 1)):
        for t in (-1, 1):
            K.ridge_cap(mesh.close, (*at(s * hu, t * hv), eave), p, "kit_lead", .14, (slope * .7, slope * .7), effort=2)


# ---- the plain blocks --------------------------------------------------------------------------------

def vedanta(mesh, b, ctx, vols, top):
    """A brick house of three storeys, a place of worship since 1941: its door up one step (one leaf: the pier has no
    room for two), and the things a place of assembly has: a sprinkler connection, an alarm bell. No emblem, no lettering."""
    got = dress(mesh, b, ctx, vols, top, door="pair", step=.15, head="key", rich=True, back=True)
    if not got:
        return
    m, front, gap = mesh.close, got["front"], got["gap"]
    room, w = got["rooms"][id(front)], front.w
    u = room.take(.6, .5, 1.0, .9)
    if u is not None:
        K.sprinkler_connection(m, w, u, .82)
        K.alarm_bell(m, w, u, 3.35)
    u = room.take(.44, 1.2, 1.7, (gap[0] - .5) / w.L)
    if u is not None:
        K.sign_panel(m, w, K.Rect(u - .19, u + .19, 1.3, 1.62), mat="kit_brass", d=.03)
    for f in got["faces"][1:]:
        if f.w.n[1] > .9 or f.w.n[1] < -.9:
            services(m, ctx, b, got["rooms"][id(f)], ("pack", "camera"), "yard" + str(f.w.n[1] > 0), 9.0)


def terrace_back(mesh, b, ctx, vols, top):
    """The house between 80 and 84 Bay State Road: its street front is the row houses' business (rows_windows,
    rows_entrances); here is the rest of it: the top of the front, and the back with its windows, a yard door,
    the brick eave with a gutter, meters, vents and cables. Nothing about its back is surveyed."""
    m, far, v = mesh.close, mesh.detail, vols[0]
    faces = K.painted(mesh, ctx)
    back = max((f for f in faces if f.w.L > 4), key=lambda f: -f.w.n[1])
    front = next(f for f in faces if f is not back and f.w.L > 4)
    bow = [f.w for f in faces if f.w.L < 4]                  # round it: the wall runs on behind
    roof = K.roofline(v)
    parapet(m, [front.w.a] + [p for x in bow for p in (x.a, x.b)] + [front.w.b], roof, front.storeys[-1].brick())
    w = back.w
    K.clear_windows(mesh, ctx, [back])
    brick = back.storeys[1].brick()
    for s in back.storeys:
        for i, q in enumerate(s.windows):
            e = 2 if s.k < 3 else 1
            if s.k == 0:                                      # the basement: small sashes behind bars
                K.window(m, w, q, "casement", head_kind="flat", head_h=.18, head_d=.03, sill_h=.09, sill_d=.06, effort=2)
                beads(m, w, q)
                K.window_bars(m, w, q.opening, rails=2, effort=2)
            else:
                K.window(m, w, q, "hung", lights=(2, 2), head_kind="segmental" if s.k < 3 else "flat", head_mat=brick if s.k < 3 else "trim_stone", head_h=.2, head_d=.03, sill_h=.1, sill_d=.07,
                         effort=e, up=.16 if (s.k, i) == (2, 1) else 0.0)
    # the yard door between two windows, at the level of the yard
    wide = back.storeys[1].windows
    u = (wide[0].opening.u1 + wide[1].opening.u0) / 2
    room = Room(w, [q for _, q in back.windows()])
    w.box(mesh, "blk_granite", u - .62, u + .62, -.2, .14, 0, .5, "flrt")
    K.nosings(m, w, u - .62, u + .62, [(.5, .14)])
    q = glass_door(mesh, ctx, w, u, .15, .86, 2.05, style="half9", mat="kit_green", frame_mat="kit_white", off=22.5, hinged=True, kick=True, sill_mat="kit_oak")
    w.box(m, "trim_stone", q.u0 - .1, q.u1 + .1, q.y1, q.y1 + .2, 0, .035, "flrtb")
    K.wall_pack(m, w, u, q.y1 + .52)
    K.glow(ctx, w, K.Rect(u - .1, u + .1, q.y1 + .42, q.y1 + .52), o=.14, mat="lit_warm", on=17.0, off=30.8)
    room.block(q.u0 - .12, q.u1 + .12, 0, 3.0)
    # three courses of brick stepping out under the eave, and a gutter on them (its pipes stand on the party lines already)
    eave = roof["soffit"] - .34
    K.sweep(m, w, K.brick_eave_profile(3, .068, .045), brick, eave - .1, ends=True)
    K.gutter(m, w, eave + .2, "kit_lead", .13, out=.14, kind="half")
    services(m, ctx, b, room, ("meter", "gas", "dryers", "tap", "conduit"), "back", eave - .12, pipe="kit_lead", over=[(-.2, .1, .02), (1.3, 1.5, .08)])
    # cables along the back between two floors, as the whole terrace has them
    for y, sag in ((4.62, .03), (4.7, .05)):
        n = 8
        K.tube(m, w, [(w.L * k / n, y - sag * math.sin(math.pi * (k % 4) / 4), .035) for k in range(n + 1)], K.round_section(.012, 4), "kit_black", caps=False, skip_back=True)
    K.junction_box(m, w, w.L * .5, 4.52, .16, .07, "kit_grey")


def hatch_and_vents(mesh, v, y, hatch, vents):
    """A hatch and plumbing vents on a flat roof, at places given as shares of its half length and half width."""
    c, eu, ev, hu, hv = G.obb(v.rings[0])
    at = lambda x, z: (c[0] + eu[0] * x * hu + ev[0] * z * hv, c[1] + eu[1] * x * hu + ev[1] * z * hv)
    G.building_clutter_hatch(mesh.detail, at(*hatch), eu, y)
    for x, z, high in vents:
        G.building_clutter_vent(mesh.detail, at(x, z), eu, y, high)


def finish(mesh, b, ctx, vols, top):
    if b.ref == TERRACE:
        terrace_back(mesh, b, ctx, vols, top)
    elif b.ref == VEDANTA:
        vedanta(mesh, b, ctx, vols, top)
    elif b.ref == BOATS:
        boathouse(mesh, b, ctx, vols, top)
    elif b.ref == ARUNDEL:
        got = dress(mesh, b, ctx, vols, top, street=(), head="splayed", rich=True, back=True)
        hatch_and_vents(mesh, vols[0], got["ys"][-1], (-.35, .3), ((.4, .1, .7), (.15, -.45, .6)))
    elif b.ref == YARD:
        got = dress(mesh, b, ctx, vols, top, door="service", blocks=False, head="flat", number=False, street=(), side=("pipe", "meter", "louvre"), rear=("gas", "tap", "conduit"))
        hatch_and_vents(mesh, vols[0], got["ys"][-1], (.3, -.25), ((-.45, .35, .8), (-.2, .5, .6)))


OWN = {CC: lenox, STONE: cottage, KOCH: koch, SHOPS: shops}
