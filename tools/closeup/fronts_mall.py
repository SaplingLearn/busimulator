"""Bare fronts of Cummington Mall and the avenue's middle, done with fronts_kit.py: Physics and Biology (3 and 5
Cummington Mall), Morse Auditorium, the Kilachand Center (CILSE), 2 Cummington Mall, the alley side of Wheelock, the lane
behind the Center for Computing & Data Sciences.

What is known of each and what is an ESTIMATE: refs/survey/bare-fronts-mall.md. No names, numbers or signs. The walls
nobody has a picture of get what such walls have; bare_walls.py, which runs after this, leaves alone what is dressed here.
"""
import math

from . import kit as K, fronts_kit as F
from .bay_state import back, even, fill

G = None

PRB, MORSE, CILSE, TWO, WHEELOCK, CDS = ("way/29630569", "way/337210330", "way/337489367", "way/29680831", "way/277435862", "way/277434241")
FORTY_FOUR, STABLE = "way/697017102", "way/1189269258"
BUILDINGS = {PRB, MORSE, CILSE, TWO, WHEELOCK, CDS, FORTY_FOUR, STABLE}

PLAIN = {
    "mall_prb_frame": (150, 153, 154),            # pale aluminium
    "mall_prb_frosted_panel": (196, 204, 204),    # the lower lights of the laboratories: frosted
    "mall_dome_metal": (176, 180, 182), "mall_dome_drum_metal": (158, 163, 166), "mall_dome_door": (138, 84, 52),
    "mall_ivy_shrub": (66, 100, 50), "mall_ivy_leaf": (78, 112, 58), "mall_ivy_leaf_dark": (52, 82, 42), "mall_ivy_leaf_new": (104, 138, 70),
    "mall_morse_door": (92, 62, 40), "mall_morse_bronze_frame": (54, 47, 41),
    "mall_gfrc_shade": (168, 165, 157),
}


def finish(mesh, b, ctx, vols, top):
    {PRB: laboratories, MORSE: auditorium, CILSE: kilachand, TWO: corner_two, WHEELOCK: alley_side, CDS: lane, FORTY_FOUR: lamps_44, STABLE: lamp_110}[b.ref](mesh, b, ctx, vols)


def near_lamp(mesh, ctx, w, u, y=3.2, mat="kit_bronze", hours=(16.2, 30.6)):
    """A lamp that costs the detail tier nothing: its body on the close tier, its light seen from afar."""
    K.wall_pack(mesh.close, w, u, y, mat, effort=2)
    K.glow(ctx, w, K.Rect(u - .13, u + .13, y - .06, y + .08), .17, "lit_neutral", *hours)


F.ITEMS.setdefault("near_lamp", (near_lamp, F.ITEMS["lamp"][1]))


def outer(raw, i, d=None):
    ring = G.offset_ring_var(raw, [G.WALL_OUT if d is None else d] * len(raw))
    return K.Wall(ring[i], ring[(i + 1) % len(ring)])


def split(L, gaps):
    """The runs of 0..L between gaps [(from, to)], for a base course that stops at doors."""
    out, u = [], 0.0
    for a, z in sorted(gaps):
        out += [(u, a)] if a - u > .05 else []
        u = max(u, z)
    return out + ([(u, L)] if L - u > .05 else [])


# ---- Physics and Biology, 3 and 5 Cummington Mall ------------------------------------------------------
# Known: two laboratory blocks the map holds as one, seen over Morse and CILSE (survey 08a); an observatory dome on the
# south-west corner of the roof, a silver ribbed drum with a rusty door and a seamed metal dome with a shutter hood (published
# text and picture, realism/photonics_metcalf.md R5). The ground floor was one sheet of lobby glass 73 m long, without a source:
# it becomes brick with laboratory windows and two glazed ways in (ESTIMATE, as R1 and R2 there propose).

SILL, HEAD, PITCH = 1.2, 2.95, 3.05


def laboratories(mesh, b, ctx, vols):
    faces = [f for f in K.painted(mesh, ctx) if f.storeys[0].band == G.B_LOBBY and f.w.L > 20]
    rnd = K.rng(b, "fronts_mall")
    for f in faces:
        w, y1 = f.w, f.storeys[0].y1
        brick, L = f.storeys[1].brick(), w.L
        # out: the sheet of glass, its bars, the two dark doors, its lights
        K.clear_box(mesh, ctx, w, K.Rect(-.5, L + .5, -.6, y1 - .02))
        bar = lambda mat, pts: mat.startswith("lmb_frame") and (lambda q: q[2] < 3.6 and q[3] < y1 + .3 and -.05 < q[4] and q[5] < 1 and -.5 < q[0] and q[1] < L + .5)(K.on(w, pts))
        for tier in ("main", "detail"):
            K.take(mesh, ctx, bar, tier)
        flat = lambda mat, pts: mat == f.storeys[0].mat and (lambda q: q[4] > -.02 and q[5] < .02 and q[3] < y1 + .02)(K.on(w, pts))
        K.take(mesh, ctx, flat, "main")
        K.clear_lit(ctx, w, K.Rect(-.1, L + .1, -1, y1))
        mall = L > 60
        ways = [(L * t - 3.0, L * t + 3.0) for t in (1 / 3, 2 / 3)] if mall else []
        holes = [r for r in even(L, PITCH, 2.0, SILL, HEAD, 1.4) if not any(r.u1 > a - .5 and r.u0 < z + .5 for a, z in ways)]
        if mall:                                            # a door for deliveries takes the place of the second window
            del holes[1]
        glazed = [K.Rect(a, z, 0, 3.4) for a, z in ways]
        fill(mesh, w, brick, -.2, y1, holes + glazed)
        for r in holes:
            window(mesh, ctx, w, r, brick, rnd)
        doors = [way_in(mesh, ctx, w, r, brick) for r in glazed]
        for a, z in split(L, [(a, z) for a, z in ways] + ([(4.0, 6.6)] if mall else [])):
            w.box(mesh.detail, "lmb_precast", a, z, -.1, .5, 0, .05, "ft")
        w.box(mesh.detail, "lmb_precast", 0, L, y1 - .32, y1 - .06, 0, .06, "ftb")          # the floor's edge over it
        gaps = holes + glazed
        piers = [(p.u1 + q.u0) / 2 for p, q in zip(holes, holes[1:]) if q.u0 - p.u1 < 1.3]
        top = vols[0].top
        if mall:
            K.joints(mesh.close, w, (L / 2,), (), 0, L, .5, y1 - .32, width=.02)             # where 3 meets 5
            items = [("door", 5.2, {"wide": 1.0, "leaves": 2, "height": 2.2}), ("fire", glazed[0].u1 + .32), ("bell", glazed[0].u1 + .32), ("tap", piers[-2], {}),
                     ("louvre", 2.1, {"y0": 3.2, "wide": 1.2, "high": .7}), ("louvre", 8.6, {"y0": 3.2, "wide": 1.2, "high": .7}), ("meters", glazed[1].u1 + .5, {"n": 1}),
                     ("pipe", .35, {"top": top}), ("pipe", L - .35, {"top": top})]
            items += [("near_lamp", u, {"y": 3.45}) for u in (piers[3], piers[6], piers[9], piers[-4])]
        else:
            items = [("pipe", .35, {"top": top}), ("near_lamp", piers[1], {"y": 3.45}), ("near_lamp", piers[-2], {"y": 3.45}), ("tap", piers[len(piers) // 2])]
        F.bare_wall(mesh, ctx, w, items, gaps=gaps)
    K.take(mesh, ctx, lambda mat, pts: mat == "chimney_brick")       # the slats of the roof's screen, which no source shows: they pay for this
    dome(mesh, ctx, vols[0])


def window(mesh, ctx, w, r, brick, rnd):
    """Three lights with a frosted strip below, sunk in the brick, a precast sill, bricks on end over it."""
    deep = .16
    back(mesh, w, r, deep, brick, bottom="lmb_precast")
    g = w.out(-deep)
    y = r.y0 + .5
    g.rect(mesh.detail, "mall_prb_frosted_panel", r.u0, r.u1, r.y0, y, .015)
    third = r.w / 3
    K.fixed(mesh.close, g.out(.015), r, "mall_prb_frame", us=(1 / 3, 2 / 3), ys=((y - r.y0) / r.h,))
    for u in (r.u0 + third, r.u1 - third):
        g.rect(mesh.detail, "mall_prb_frame", u - .03, u + .03, r.y0, r.y1, .018)
    w.box(mesh.detail, "lmb_precast", r.u0 - .08, r.u1 + .08, r.y0 - .13, r.y0, 0, .07, "f")
    w.box(mesh.close, "lmb_precast", r.u0 - .08, r.u1 + .08, r.y0 - .13, r.y0, 0, .07, "tlrb")
    K.head(mesh.close, w, r, "soldier", brick, h=.22, d=.012, ears=0)
    if rnd.random() < .62:
        on, off = 15.9 + rnd.random() * .8, 20.5 + rnd.random() * 3
        K.glow(ctx, g, K.Rect(r.u0 + .06, r.u1 - .06, y + .04, r.y1 - .06), .03, "lit_neutral", on, off)


def way_in(mesh, ctx, w, r, brick):
    """Six metres of glass set back in the brick, a pair of doors between sidelights, a thin metal hood before it."""
    deep = .4
    back(mesh, w, r, deep, brick, bottom="blk_granite")
    g, u = w.out(-deep), r.u
    d = F.entrance(mesh, ctx, g, u, "s2s", "doors", 0, .95, 2.2, transom=.8, side=.55, mat="mall_prb_frame", lit="lit_warm", hours=(15.6, 30.5), mat_out=0)
    F.lobby_front(mesh, ctx, g, [(r.u0 + .04, d.u0, 1), (d.u1, r.u1 - .04, 1)], .1, r.y1 - .03, bars=(2.25,), mat="mall_prb_frame", rim=.06)
    for a, z in ((r.u0 + .12, d.u0 - .08), (d.u1 + .08, r.u1 - .12)):
        K.glow(ctx, g, K.Rect(a, z, .2, r.y1 - .12), .03, "lit_warm", 15.6, 30.5)
    up = K.Wall(w.a, w.b, tops=True)
    K.canopy(mesh, up, u - 1.9, u + 1.9, 3.02, 1.1, .16, "mall_prb_frame", "kit_steel", lamps=3, ctx=ctx, small=mesh.close, effort=1)
    K.intercom(mesh.close, w, r.u1 + .22, 1.4)
    K.bollard(mesh, w.at(u - 2.5, .75), 0, 1.0, .09, "kit_steel", effort=0)
    K.bollard(mesh, w.at(u + 2.5, .75), 0, 1.0, .09, "kit_steel", effort=0)
    return d


def dome(mesh, ctx, v):
    """The observatory on the south-west corner of the roof."""
    c, y, r, h = (480.9, -152.5), v.top + G.roof_up(v.top), 2.75, 2.6
    axis = K.at_point(c, (.97, -.23), tops=True)            # its door faces the roof
    ring = [(c[0] + r * math.cos(math.pi * k / 6), c[1] + r * math.sin(math.pi * k / 6)) for k in range(12)]
    ctx.record(ring, y, y + h + 2.0)
    K.lathe(mesh, axis, (0, y, 0), [(r, -.1), (r, h), (r + .16, h), (r + .16, h + .16), (r, h + .16)], "mall_dome_drum_metal", sides=16, back=True)
    K.dome_ribs(mesh, c, r, y + h + .16, 2.75, ribs=16, mat="mall_dome_metal", effort=0)
    K.lathe(mesh, axis, (0, y + h + .16, 0), [(r * math.cos(math.pi / 2 * k / 5), 2.75 * math.sin(math.pi / 2 * k / 5)) for k in range(5)] + [(0, 2.75)],
            "mall_dome_metal", sides=16, back=True, caps=False)
    # the hood over the shutter: a raised strip from the ring over the crown
    P = [(math.cos(math.pi / 2 * k / 5) * (r + .14), y + h + .16 + (2.75 + .14) * math.sin(math.pi / 2 * k / 5)) for k in range(6)]
    P.append((-.9, P[-2][1] + .1))
    for (a, ya), (z, yz) in zip(P, P[1:]):
        axis.face(mesh, "mall_dome_drum_metal", [(-.75, ya, a), (.75, ya, a), (.75, yz, z), (-.75, yz, z)])
        for s in (-1, 1):
            q = [(.75 * s, ya - .3, a - .1), (.75 * s, ya, a), (.75 * s, yz, z), (.75 * s, yz - .3, z - .1)]
            axis.face(mesh.detail, "mall_dome_drum_metal", q if s > 0 else q[::-1])
    door = K.Wall(axis.at(-.45, r + .03), axis.at(.45, r + .03))
    door.box(mesh.detail, "mall_dome_door", 0, .9, y + .05, y + 1.95, -.4, .02, "flrt")


# ---- Morse Auditorium ----------------------------------------------------------------------------------
# Known: white marble under heavy vine (read), a dome, a flight of steps on the map before the middle of the north wall. Where
# the vine grows, the look of the door and of its lamps: ESTIMATE. The door stands half a bay beside the wall's middle, because
# the wall is drawn with six bays (landmark_morse()); seven would put it right.

DOOR = (.95, 2.75)                               # half width and spring of its arch: MORSE_DOOR


def auditorium(mesh, b, ctx, vols):
    out = G.wall_out(vols[0].top)
    walls = [outer(vols[0].rings[0], i, out) for i in range(4)]
    ivy(mesh, b, ctx, walls[:3])
    north = walls[1]
    L, R = north.L, G.MORSE_RECESS
    u = G.MORSE_CORNER + min(((i + .5) * (L - 2 * G.MORSE_CORNER) / 6 for i in range(6)), key=lambda q: abs(q + G.MORSE_CORNER - L / 2))
    deep = north.out(-R)
    hw, spring = DOOR
    # out: two black slabs with a bar across
    mine = lambda mat, pts: mat in ("door", "morse_frame") and (lambda q: u - hw - .05 < q[0] and q[1] < u + hw + .05 and q[3] < spring + .1)(K.on(deep, pts))
    K.take(mesh, ctx, mine)
    frame = "mall_morse_bronze_frame"
    K.door(mesh.close, deep, u, 0, .86, 2.5, 2, "panel6", "mall_morse_door", frame, handle="pull", metal="kit_brass", kick=True, closed_by=False, transom=0, far=mesh.detail)
    for s in (-1, 1):
        deep.box(mesh.detail, frame, *sorted((u + s * .9, u + s * hw)), 0, spring, 0, .06, "f")
    deep.box(mesh.detail, frame, u - hw, u + hw, 2.55, spring + .03, 0, .1, "fb")
    for k in range(1, 5):                                                                    # the rays of the light over it
        a = math.pi * k / 5
        c, s = math.cos(a), math.sin(a)
        deep.face(mesh.close, frame, [(u + .3 * c - .02 * s, spring + .3 * s - .02 * c, .05), (u + .3 * c + .02 * s, spring + .3 * s - .02 * c, .05), (u + (hw - .03) * c + .02 * s, spring + (hw - .03) * s, .05), (u + (hw - .03) * c - .02 * s, spring + (hw - .03) * s, .05)])
    north.box(mesh.close, "blk_granite", u - hw - .1, u + hw + .1, -.02, .03, -R, .28, "flrt")   # a worn step
    for s in (-1, 1):                                                                        # a lantern on either side
        x = u + s * (hw + .52)
        K.lantern(mesh.close, north, x, 2.55, "kit_black", h=.5, o=.22)
        K.glow(ctx, north, K.Rect(x - .09, x + .09, 2.44, 2.72), .3, "lit_warm", 16.2, 30.5)
    F.bare_wall(mesh, ctx, north, [("camera", L - 1.0, {"y": 4.1, "kind": "dome"})])
    # the sides of the thin glazing bars show from near by only: they pay for the new door's plain copy
    thin = lambda mat, pts: mat == "morse_frame" and min(p[1] for p in pts) > 5 and max(p[0] for p in pts) - min(p[0] for p in pts) + max(p[2] for p in pts) - min(p[2] for p in pts) < .09
    K.take(mesh, ctx, lambda mat, pts: thin(mat, pts) and abs(K.on(deep, pts)[1] - K.on(deep, pts)[0]) < .01, to="close")
    # copper rain pipes at the corners, a lamp and the services to the walk beside the laboratory (ESTIMATE)
    east, west = walls[0], walls[2]
    for w in (east, west):
        F.bare_wall(mesh, ctx, w.out(.07), [("pipe", x, {"top": 10.8, "mat": "morse_copper_dk"}) for x in (.45, w.L - .45)])
    bay = (west.L - 2 * G.MORSE_CORNER) / 9
    pier = lambda k: G.MORSE_CORNER + k * bay
    F.bare_wall(mesh, ctx, west, [("near_lamp", pier(2), {"y": 3.9}), ("near_lamp", pier(6), {"y": 3.9})])
    F.bare_wall(mesh, ctx, east.out(.08), [("fire", pier(1))])


def ivy(mesh, b, ctx, walls):
    """The vine: what was drawn as flat patches with sharp points becomes a softer under-layer with leaves over it and
    beyond its edge. 2 triangles a leaf, on the close tier."""
    patches = []
    K.take(mesh, ctx, lambda mat, pts: mat.startswith("morse_vine"), "main", lambda m, mat, pts, uvs: patches.append((mat, pts)))
    where = {}
    for mat, pts in patches:
        best = max(walls, key=lambda w: (lambda q: q[4] > .05 and q[5] < .2 and q[0] > -.5 and q[1] < w.L + .5)(K.on(w, pts)))
        where.setdefault(id(best), (best, []))[1].append((mat, pts))
    rnd = K.rng(b, "ivy")
    for w, got in where.values():
        for mat, pts in got:
            if mat != "morse_vine":
                continue
            q = [((x - w.a[0]) * w.eu[0] + (-z - w.a[1]) * w.eu[1], y) for x, y, z in pts]
            cu, cy = q[0]
            rim = q[1:-1] if len(q) > 4 else q[1:]
            if len(rim) < 3:
                continue
            w.shape(mesh, "mall_ivy_shrub", K._ccw([(cu + (u - cu) * .84, max(.02, cy + (y - cy) * .84)) for u, y in rim]), .07 + .02 * rnd.random())
            size = abs(K._area(rim))
            for _ in range(round(size * 19)):
                i = rnd.randrange(len(rim))
                (ua, ya), (ub, yb), s = rim[i], rim[(i + 1) % len(rim)], rnd.random()
                f = .45 + .63 * rnd.random() ** .7                                           # most of them toward the edge
                u, y = cu + (ua + (ub - ua) * s - cu) * f, cy + (ya + (yb - ya) * s - cy) * f
                leaf(mesh.close, w, min(max(u, .1), w.L - .1), max(.12, y), rnd)


def leaf(m, w, u, y, rnd):
    k, a = .2 + .13 * rnd.random(), -math.pi / 2 + (rnd.random() - .5) * 1.7
    o, tilt = .1 + .06 * rnd.random(), .12 + .3 * rnd.random()
    d, s = (math.cos(a), math.sin(a)), (-math.sin(a), math.cos(a))
    P = lambda t, x, z: (u + d[0] * t * k + s[0] * x * k, max(.02, y + d[1] * t * k + s[1] * x * k), o + z * k)
    t = rnd.random()
    mat = "mall_ivy_leaf" if t < .5 else "mall_ivy_leaf_dark" if t < .85 else "mall_ivy_leaf_new"
    w.face(m, mat, [P(-.5, 0, 0), P(-.08, -.46, tilt * .3 - .1), P(.5, 0, tilt), P(-.08, .46, tilt * .3 - .1)])


# ---- the Kilachand Center (CILSE) ----------------------------------------------------------------------
# Known: the way in lies to the west, toward the plaza before the College of Communication; on the courts to the south and the
# east the concrete panels are as wide as the glass between them and no lobby stands behind (published text,
# realism/myles_sargent.md 7, 8). The number and the places of the doors, how far the lobby reaches, the yard's doors: ESTIMATE.

LOBBY = 14.0                                     # m of the south wall, from the plaza, that stay glass


def kilachand(mesh, b, ctx, vols):
    faces = {}
    for f in K.painted(mesh, ctx):
        if f.y0 < 1 and f.w.L > 20 and f.storeys[0].band == G.B_LOBBY:
            faces["west" if f.w.n[0] < -.8 else "east" if f.w.n[0] > .8 else "south" if f.w.n[1] < -.8 else "north"] = f
    west, south, east = (faces[k].w for k in ("west", "south", "east"))
    y1 = faces["west"].storeys[0].y1
    # the way in from the plaza: two banks of doors in the lobby's glass, on its own rhythm of three panes a bay
    pane = west.L / 9 / 3
    K.clear_lit(ctx, west, K.Rect(-.1, west.L + .1, -1, y1))
    gaps = []
    for k in (5, 11):
        q = F.entrance(mesh, ctx, west, pane * (k + .5), "2", "doors", 0, .95, 2.35, transom=.42, mat="kit_alum", pane=False, mat_out=.29)
        gaps.append(q)
    mid = pane * 8.5
    for i in range(9):                                       # a lobby is lit to the last (its panes one by one, as beside it)
        west_light = K.Rect(i * west.L / 9 + .03, (i + 1) * west.L / 9 - .03, 0, y1 - .5)
        K.glow(ctx, west, west_light, .012, "lit_warm", 15.6, 26.0)
    for a, z in west.spans([(q.u0, q.u1) for q in gaps]):
        west.box(mesh.close, "blk_granite", a, z, -.1, .16, 0, .1, "ftlr")
    west.box(mesh.close, "kit_steel", mid - .06, mid + .06, .85, 1.15, 0, .05, "flrtb")        # the push plate between them
    K.take(mesh, ctx, lambda mat, pts: mat == "blk_frame" and min(p[1] for p in pts) > 3.5, to="close")        # the joints of the copper soffit: seen from below it
    # the courts: panels down to the ground under the panels above, a dark reveal beside each
    pw, gap = G.CILSE_PANEL
    for w, first in ((south, LOBBY), (east, 0.0)):
        K.clear_lit(ctx, w, K.Rect(-.1, w.L + .1, -1, y1))
        n = max(1, int((w.L - gap) // (pw + gap)))
        pad = (w.L - n * pw - (n - 1) * gap) / 2
        last = w.L - 7.5 if w is east else w.L                 # the avenue's end of the east wall is the lobby's again
        got = [pad + m * (pw + gap) for m in range(n)]
        solid = [a for a in got if a > first and a + pw < last]
        lobby = [(0, solid[0] - .05)] if w is south else [(solid[-1] + pw + .05, w.L)]
        for a in solid:
            w.box(mesh, "myles_gfrc", a, a + pw, -.2, y1 + .4, 0, .16, "flr")
            w.box(mesh.close, "mall_gfrc_shade", a, a + pw, y1 / 2 - .008, y1 / 2 + .008, .16, .17, "f")
        for a, z in zip(solid, solid[1:]):                     # a slim window between two of them
            r = K.Rect(a + pw + .1, z - .1, .9, y1 - .45)
            for y0, h in ((-.1, .9), (r.y1, y1 + .3)):
                w.rect(mesh, "mall_gfrc_shade", a + pw, z, y0, h, .03)
            K.fixed(mesh.close, w.out(.01), K.Rect(a + pw + .02, z - .02, .9, r.y1), "kit_bronze", us=(), ys=(.5,), bar=.05, proud=.05)
            if K.rng(b, f"court{a:.1f}").random() < .55:
                K.glow(ctx, w, r, .02, "lit_neutral", 16.0, 21.5)
        for a, z in lobby:
            for i in range(max(1, round((z - a) / 3.0))):
                p = (z - a) / max(1, round((z - a) / 3.0))
                K.glow(ctx, w, K.Rect(a + i * p + .03, a + (i + 1) * p - .03, 0, y1 - .5), .012, "lit_warm", 15.6, 26.0)
            w.box(mesh.close, "blk_granite", a, z, -.1, .16, 0, .1, "ftlr")
        # doors, grilles and lamps on the panels, not on the glass between them
        p = w.out(.16)
        c = [a + pw / 2 for a in solid]
        if w is south:                                         # the yard's end: deliveries, a pair of steel doors, the plant's grilles
            items = [("roller", c[-2], {"wide": 2.3, "height": 3.1, "guard": False}), ("door", c[-3], {"leaves": 2, "wide": .9}), ("louvre", c[-1], {"y0": .5, "wide": 1.8, "high": 2.6, "pitch": .14}),
                     ("louvre", c[-5], {"y0": 2.7, "wide": 1.6, "high": .8}), ("near_lamp", c[-2], {"y": 3.6}), ("near_lamp", c[2], {"y": 3.4}), ("near_lamp", c[5], {"y": 3.4}), ("tap", c[1]), ("meters", c[-5], {"n": 2, "top": 2.6})]
        else:
            items = [("door", c[2], {}), ("near_lamp", c[5], {"y": 3.4}), ("louvre", c[0], {"y0": .5, "wide": 1.8, "high": 2.6, "pitch": .14}), ("fire", c[-1])]
        for it in items:
            u = it[1]
            F.bare_wall(mesh, ctx, p.part(u - pw / 2, u + pw / 2), [(it[0], pw / 2, *it[2:])])


# ---- 2 Cummington Mall ---------------------------------------------------------------------------------
# Known: a five-storey block of 1905 or 1916 (filed). Nobody has a picture of its doors: a glazed pair on the Mall and a steel
# door on Blandford Mall take the place of two house doors that cut into the windows (ESTIMATE, realism/cummington.md E).

def corner_two(mesh, b, ctx, vols):
    faces = [f for f in K.painted(mesh, ctx, ahead=False) if f.y0 < 1]
    for f in faces:
        w, s = f.w, f.storeys[0]
        if w.n[1] < -.5:
            continue
        doors = [q for q in old_doors(mesh, ctx, w)]
        mid = w.L / 2 if not doors else sum(doors) / len(doors)
        K.clear_box(mesh, ctx, w, K.Rect(mid - 1.9, mid + 1.9, -.6, 4.3), 1.6, ("detail", "main", "close"))
        K.clear_lit(ctx, w, K.Rect(mid - 1.1, mid + 1.1, -1, 4.2))
        every = sorted(s.windows + s.hidden, key=lambda r: r.u0)
        if w.n[1] > .5:
            r = min(every, key=lambda r: abs(r.u - mid))
            s.blank(mesh, r)
            K.clear_lit(ctx, w, r)
            q = F.entrance(mesh, ctx, w.out(.02), r.u, "s2s", "canopy", 0, .91, 2.2, transom=.55, side=.4, mat="kit_bronze", shell="blk_granite", edge="kit_bronze", lamps=3,
                           lit="lit_warm", hours=(15.6, 30.5), depth=1.0, over=.35, thick=.18)
            taken = [(q.u0, q.u1)]
        else:
            free = [(p.u1 + q.u0) / 2 for p, q in zip(every, every[1:])]
            u = min(free, key=lambda x: abs(x - mid))
            F.bare_wall(mesh, ctx, w, [("door", u, {"wide": .95, "mat": "kit_bronze"})])
            taken = [(u - .6, u + .6)]
        # what was cleared with the old door: the course at the foot and the sills beside it
        for a, z in w.spans(taken, mid - 1.9, mid + 1.9):
            w.box(mesh.detail, "blk_granite", a, z, -.1, .7, 0, .06, "ft")
        for r in every:
            if abs(r.u - mid) < 1.9 + r.w / 2 and not any(a < r.u < z for a, z in taken):
                K.sill(mesh.detail, w, r, "trim_concrete", effort=0)
                K.head(mesh.detail, w, r, "flat", "trim_concrete", effort=0)
        lamps = [(p.u1 + q.u0) / 2 for p, q in zip(every, every[1:])]
        F.bare_wall(mesh, ctx, w, [("near_lamp", u, {"y": 3.5}) for u in (lamps[1], lamps[-2])])


def old_doors(mesh, ctx, w):
    out = []
    for tier in (mesh, mesh.detail):
        for mat in ("blk_leaf", "door"):
            p = tier.prims.get(mat)
            if p is None:
                continue
            start = ctx.start["main" if tier is mesh else "detail"].get(mat, (0, 0, 0))[0]
            for i in range(start, p.n):
                u, _, y, _, o, _ = K.on(w, [tuple(p.pos[3 * i:3 * i + 3])])
                if -.2 < o < 1.0 and -1 < u < w.L + 1 and y < 3:
                    out.append(u)
    return out


# ---- Wheelock from the alley, the lane behind the data sciences tower ------------------------------------
# Nobody has a picture of Wheelock's rear: ordinary things in ordinary places (ESTIMATE).

def alley_side(mesh, b, ctx, vols):
    raw = vols[0].rings[0]
    i = max(range(4), key=lambda i: G.right_normal(raw[i], raw[(i + 1) % 4])[1])
    w = outer(raw, i)
    holes = [r for y0, y1 in ((1.0, 3.2), (4.7, 6.5)) for r in even(w.L, 2.9, 1.05, y0, y1, 1.2)]
    low = holes[:len(holes) // 2]
    side = lambda q: q[1] - q[0] < .005 and -.02 < q[4] and q[5] < .1 and q[3] < 11
    K.take(mesh, ctx, lambda mat, pts: mat == "bay_whk_stone" and side(K.on(w, pts)), to="close")       # the ends of sills and keystones pay for what follows
    pier = [(p.u1 + q.u0) / 2 for p, q in zip(low, low[1:])]
    items = [("door", pier[3], {"wide": .95, "lamp": False}), ("near_lamp", pier[3], {"y": 2.62}), ("door", pier[9], {"wide": .95, "lamp": False}), ("near_lamp", pier[9], {"y": 2.62}), ("near_lamp", pier[6], {"y": 3.75}), ("near_lamp", pier[1], {"y": 3.75}), ("near_lamp", pier[12], {"y": 3.75}),
             ("meters", pier[4], {"n": 2}), ("gas", pier[5]), ("fire", pier[8]), ("tap", pier[10]), ("pipe", .35, {"top": 10.9}), ("pipe", pier[7], {"top": 10.9}), ("pipe", w.L - .35, {"top": 10.9})]
    F.bare_wall(mesh, ctx, w, items, gaps=[r.grow(.1, .16, .34) for r in holes], base=.6, base_mat="blk_granite")


def lane(mesh, b, ctx, vols):
    """The dark stone foot towards the lane: known are its loading door, service door and grille (architect's plan, cds.py).
    The slabs' joints, lamps over the doors and a second grille at the west end, where the pass over the bare walls had
    hung a sash window: ESTIMATE."""
    C = next((v.cds for v in vols if hasattr(v, "cds")), None)
    if C is None:
        return
    X = C["to_xy"]
    for p, q, what, arc in C["walls"]:
        if what != "stone" or (p[1] + q[1]) / 2 < 30 or math.hypot(q[0] - p[0], q[1] - p[1]) < 20:
            continue
        w = K.Wall(X(*p), X(*q))
        at = lambda u: p[0] - u
        doors = [K.Rect(at(38.6), at(31.7), 0, 4.3), K.Rect(at(30.2) - .6, at(30.2) + .6, 0, 2.3), K.Rect(at(27.5), at(23.5), 2.6, 4.6)]
        for y in (1.2, 2.4, 3.6):
            for a, z in w.spans([(r.u0 - .05, r.u1 + .05) for r in doors if r.y0 < y < r.y1]):
                w.rect(mesh.close, "kit_dark", a, z, y - .008, y + .008, .004)
        n = round(w.L / 2.4)
        for k in range(1, n):
            u = w.L * k / n
            for lo in range(4):
                y0, y1 = 1.2 * lo, min(1.2 * (lo + 1), 4.75)
                x = u + (.6 if lo % 2 else -.6)
                if not any(r.u0 - .05 < x < r.u1 + .05 and r.y0 < y1 and r.y1 > y0 for r in doors):
                    w.rect(mesh.close, "kit_dark", x - .008, x + .008, y0, y1, .004)
        free = lambda a: .8 < a < w.L - .8
        items = [("near_lamp", at(30.2), {"y": 2.75})] + [("near_lamp", at(x), {"y": 4.5}) for x in (37.2, 33.1)]
        west = w.L - 2.2
        items += [("near_lamp", west, {"y": 2.6}), ("fire", west - 2.0), ("camera", west - 2.6, {"y": 3.2})]
        K.louvre(mesh.close, w, K.Rect(west - 1.1, west + 1.1, .5, 1.9), "cds_edge_metal", .12)
        F.bare_wall(mesh, ctx, w, [i for i in items if free(i[1])], gaps=[r.grow(-.06) for r in doors])


# ---- lamps at two doors of the Mall that stood in the dark (ESTIMATE; the doors: cummington.py, cummington_west.py) ------

def lamps_44(mesh, b, ctx, vols):
    raw = vols[0].rings[0]
    w = outer(raw, max(range(len(raw)), key=lambda i: G.right_normal(raw[i], raw[(i + 1) % len(raw)])[1] * G.dist(raw[i], raw[(i + 1) % len(raw)])), .3)
    for u in (41.55, 46.45):                                # on the two brick piers of the entrance
        w.box(mesh.close, "cum_44_frame", u - .09, u + .09, 2.3, 2.85, 0, .13, "flrtb")
        w.box(mesh.close, "kit_lamp", u - .06, u + .06, 2.38, 2.77, .13, .135, "f")
        K.glow(ctx, w, K.Rect(u - .07, u + .07, 2.36, 2.79), .15, "lit_neutral", 16.2, 30.6)


def lamp_110(mesh, b, ctx, vols):
    raw = vols[0].rings[0]
    w = outer(raw, max(range(len(raw)), key=lambda i: G.right_normal(raw[i], raw[(i + 1) % len(raw)])[0]), .3)
    u, y = 15.7, 4.75
    K.gooseneck(mesh.close, w, u, y, reach=.6)
    K.glow(ctx, w, K.Rect(u - .13, u + .13, y - .2, y - .04), .62, "lit_warm", 16.2, 30.6)
