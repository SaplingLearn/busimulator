"""Bare fronts between 860 Commonwealth Avenue and the Law School (package P2 centre): what their builders left out at
the doors, on walls taken for hidden and on the service bays of 850. Uses fronts_kit.py; example: fronts_first.py.

No photograph could be looked at for this module. READ and SEEN are taken from the older notes in refs/survey; what is
marked ESTIMATE is only what such a front ordinarily has. Which is which, building by building: refs/survey/fronts-centre.md.
"""
import math

from . import kit as K, fronts_kit as F
from . import bay_state, law

G = None

REDSTONE, MUGAR, TOWER, LIBRARY = "way/485223500", "way/130209089", "way/485223499", "way/29936567"
ACADEMY, STATION, SHOPS = "way/29922737", "way/985664753", "way/212272917"
BUILDINGS = {REDSTONE, MUGAR, TOWER, LIBRARY, ACADEMY, STATION, SHOPS}
SHELL = "metal_6f6a62"                                # Redstone's portals: bronze-grey metal (ESTIMATE)
PLAIN = {SHELL: (111, 106, 98)}


def finish(mesh, b, ctx, vols, top):
    {REDSTONE: redstone, MUGAR: mugar, TOWER: tower, LIBRARY: library, ACADEMY: academy, STATION: station, SHOPS: amory}[b.ref](mesh, b, ctx, vols[0])


def edges(ring, d):
    """The drawn walls of an outline, d outside it, in the order of its corners."""
    q = G.offset_ring_var(ring, [d] * len(ring))
    return [K.Wall(a, c) for a, c in zip(q, q[1:] + q[:1])]


def facing(walls, p):
    """The wall a plan point lies on (or nearest before), and where on it."""
    def far(w):
        u = (p[0] - w.a[0]) * w.eu[0] + (p[1] - w.a[1]) * w.eu[1]
        return math.dist(p, w.at(min(max(u, 0), w.L))), u
    w = min(walls, key=lambda w: far(w)[0])
    return w, far(w)[1]


def lamp(mesh, ctx, w, u, y, mat="kit_bronze", o=0.0):
    """A wall lamp on the close tier alone, where the detail tier has no room."""
    K.wall_pack(mesh.close, w.out(o), u, y, mat, effort=2)
    K.glow(ctx, w, K.Rect(u - .13, u + .13, y - .06, y + .08), o + .16, "lit_neutral", 16.2, 30.6)


# ---- Sumner M. Redstone Building ---------------------------------------------------------------------
# READ: the glazed atrium beside the tower is the main entrance of both buildings, onto the forecourt to the south, with
# walls of glass to the south and east. That it is the notch of the outline there, and all the sizes: ESTIMATE.

def redstone(mesh, b, ctx, v):
    walls = edges(v.rings[0], G.wall_out(v.top))
    for p, plan, front, kind in (((20.58, 84.65), "s22s", .95, "main"), ((-1.861, 79.442), "2", .4, "side"), ((-.461, 145.448), "2", .4, "side")):
        w, u = facing(walls, p)
        if kind == "side":                            # the plain doors of the generic style, with step, hood and rods
            K.clear_box(mesh, ctx, w, K.Rect(u - 2.6, u + 2.6, -.3, 5.2), 2.0)
            K.take(mesh, ctx, lambda mat, pts: mat == "blk_iron" and abs((K.on(w, pts)[0] + K.on(w, pts)[1]) / 2 - u) < 3.5 and K.on(w, pts)[3] < 7, "detail")
        K.clear_lit(ctx, w, K.Rect(u - 1.3, u + 1.3, 0, 2.9), reach=.2)
        # before the bars of the glass that is there (.14 deep); the portal closes the gap
        F.entrance(mesh, ctx, w.out(.16), u, plan, "portal", 0, .95, 2.3, transom=.4, side=.55, shell=SHELL, head=2.95, jamb=.16, lintel=.34,
                   front=front, back=-.16, lamps=4 if kind == "main" else 2, far=False, lit="lit_warm", hours=(15.8, 24.8))


# ---- Mugar Memorial Library ----------------------------------------------------------------------------
# The four pairs of doors stand where landmark_mugar() put them (generic, ESTIMATE); here they get real leaves, and lamps.

def mugar(mesh, b, ctx, v):
    for c, n, wide, bay in (((-65.517, 120.556), (-.18011, -.98365), 1.657, 2.9), ((-62.664, 120.034), (-.18011, -.98365), 1.657, 2.9),
                            ((-45.592, 86.577), (-.15297, -.98823), 1.993, 3.314), ((-42.317, 86.071), (-.15297, -.98823), 1.993, 3.314)):
        h, eu = 3.0, (-n[1], n[0])
        w = K.Wall((c[0] - eu[0] * h, c[1] - eu[1] * h), (c[0] + eu[0] * h, c[1] + eu[1] * h))
        K.clear_box(mesh, ctx, w, K.Rect(h - wide / 2 - .3, h + wide / 2 + .3, -.05, 3.1), .3, ("detail",))
        K.clear_lit(ctx, w, K.Rect(h - wide / 2, h + wide / 2, 0, 3), reach=.2)
        F.entrance(mesh, ctx, w, h, "2", "doors", 0, (wide - .171) / 2, 2.3, transom=.55, mat="gsu_frame", glass="glass_dark", lit="lit_warm", hours=(15.8, 26.0))
        for s in (-1, 1):
            u = h + s * bay / 2
            if s < 0 or c in ((-62.664, 120.034), (-42.317, 86.071)):
                lamp(mesh, ctx, w, u, 3.1, o=G.MUGAR_PIER_D)


# ---- Law Tower and Law library -------------------------------------------------------------------------

def tower(mesh, b, ctx, v):
    """Three pairs of doors with leaves, pulls and kick plates in the concrete portal (SEEN: portal and pairs, law.py)."""
    w, _ = facing(edges(v.rings[0], G.WALL_OUT), (37.3, 124.0))
    t = lambda u: law.at_(w.at(u))[1]
    u0, u1 = law.SPLIT[1] - t(0), w.L
    c = u0 + (u1 - u0) * .275                         # as in law._ground()
    K.clear_box(mesh, ctx, w, K.Rect(c - 2.3, c + 2.3, -.05, 2.6), .3, ("close",))
    F.entrance(mesh, ctx, w.out(.15), c, "222", "doors", 0, .69, 2.3, transom=.5, mat="law_window_frame", metal="law_mast_metal", far=False, pane=True,
               lit="lit_warm", hours=(15.6, 25.0))
    K.lamp_grid(mesh.close, w, c - 2.2, c + 2.2, .3, .85, 2.946, 3, ctx=ctx, r=.08)


def library(mesh, b, ctx, v):
    """Lamps over the two service doors and under the overhang of the north front (ESTIMATE)."""
    walls = edges(v.rings[0], G.WALL_OUT)
    for p, back in (((43.398, 78.583), 0), ((58.242, 94.57), law.EAST_IN)):
        w, u = facing(walls, p)
        lamp(mesh, ctx, w.out(-back), u, 2.55)
    w, _ = facing(walls, (52.7, 116.6))
    K.lamp_grid(mesh.close, w, 1.0, w.L - 3.6, -1.6, -1.1, law.MID - .404, 6, ctx=ctx, r=.09)


# ---- Boston University Academy ----------------------------------------------------------------------------
# READ: the frieze of the sea runs along the top of the building; SEEN on University Road and the lawn. bay_state.py left
# the sides to the parking lot and the west plain: carried on there (ESTIMATE), on the close tier.

def academy(mesh, b, ctx, v):
    t = bay_state.Site(mesh, b, ctx, [v], use=v.use)
    near = bay_state.Site(mesh, b, ctx, [v], use=v.use)
    near.far = mesh.close
    P, E = bay_state.ACAD_PIER, bay_state.ACAD_END
    kinds = ("weed", "fish", "wave", "coil")
    for w in t.walls(t.outer()):
        n = w.n
        if w.L < 8:                                   # the plain return beside University Road: a way out and what goes with it
            K.door(mesh.close, w, w.L * .62, 0, .95, 2.15, 1, "flush", "kit_grey", "kit_grey", handle="lever", metal="kit_steel", kick=True, closed_by=True)
            F.bare_wall(mesh, ctx, w, [("cabinet", w.L * .22, {"wide": .8})], base=0)
            lamp(mesh, ctx, w, w.L * .62, 2.75)
            continue
        nb = max(1, round((w.L - 2 * E + P) / (6.35 + P)))
        bay = (w.L - 2 * E - (nb - 1) * P) / nb
        mids = [E + k * (bay + P) - P / 2 for k in range(1, nb)]
        fine = n[1] < -.5 and w.L < 30 or n[0] > .5 and w.L > 30 or n[0] < -.5 and w.L > 33         # as in bay_state.academy()
        if not fine:
            for a, z, c in [(0, E, 7)] + [(u - P / 2, u + P / 2, 5) for u in mids] + [(w.L - E, w.L, 7)]:
                bay_state.flutes(mesh.close, w, a + .06, z - .06, 1.3, 9.2, c)
            at = [.95] + mids + [w.L - .95]
            for u in at:
                bay_state.shell(mesh.close, w, u, 9.46, 1.0)
            i = 0
            for a, z in zip(at, at[1:]):
                a, z = a + .72, z - .72
                k = round((z - a) / 1.35)
                for j in range(k):
                    bay_state.sea(near, w, a + (z - a) * j / k + .06, a + (z - a) * (j + 1) / k - .06, 9.38, 10.62, kinds[i % 4])
                    i += 1
        for u in mids[::2]:                           # lamps on every other pier
            lamp(mesh, ctx, w, u, 3.6, o=.09)
        if n[1] < -.5 and w.L < 30:                   # both sides of the way in, and what lies before it
            c = E + bay / 2
            lamp(mesh, ctx, w, E / 2, 2.9, o=.09)
            w.box(mesh.close, "kit_rubber", c - .95, c + .95, -.02, .012, .05, .28, "flrt")


# ---- 850: the service station -----------------------------------------------------------------------------

def station(mesh, b, ctx, v):
    """READ: a station with two service bays. What stands at such bays, all ESTIMATE: posts, lamps over the doors, rain pipes, a tap."""
    walls = edges(v.rings[0], G.WALL_OUT)
    front, _ = facing(walls, (-494.5, 58.4))
    L = front.L
    for u in STATION_POSTS:
        F._bollard(mesh, ctx, front, u, .75, "kit_yellow", 1.0, .085)
    for u in STATION_LAMPS:
        K.gooseneck(mesh.close, front.out(.12), u, 4.62, reach=.8, drop=.05, effort=2)
        K.glow(ctx, front, K.Rect(u - .13, u + .13, 4.44, 4.54), .95, "lit_warm", 16.2, 30.2)
    for u in (.16, L - .16):
        K.downspout(mesh.close, front, u, 8.3, 0, "kit_steel", over=[(3.7, 4.6, .16)], hopper=True, effort=2)


STATION_POSTS, STATION_LAMPS = (.32, 7.1, 13.9), (3.5, 10.7, 17.0)      # from the left as one faces the bays


# ---- 860 to 872: the wing on Amory Street --------------------------------------------------------------------

def amory(mesh, b, ctx, v):
    """Rain pipes and a gutter head on the ribbed wall, a lamp and a small lid over its door (ESTIMATE)."""
    walls = edges(v.rings[0], G.WALL_OUT)
    w, _ = facing(walls, (-532.0, 54.0))
    front, back = facing(walls, (-551.0, 76.2))[0], v.rings[0][9]
    deep = (front.a[0] - back[0]) * front.n[0] + (front.a[1] - back[1]) * front.n[1]
    w = w.part(0, w.L - deep)                          # the wing alone, up to where the arches of the head block begin
    door = w.L - 12.5                                  # as in west_small.amory_wing()
    for u in (w.L - 21.5, w.L - 37.5, w.L - 53.5):
        if u > .5:
            K.downspout(mesh.close, w, u, 5.8, .12, "kit_steel", hopper=True, effort=2)
    K.canopy(mesh, K.Wall(w.a, w.b, tops=True), door - .85, door + .85, 2.85, .95, .12, "ws_silver_metal", lamps=1, ctx=ctx, small=mesh.close)
