"""Flat roofs and their edges on every ordinary building, and eight buildings of their own.

Two jobs. finish() dresses the eight buildings of BUILDINGS from the pavement up. tops() runs after
finish() on every building: from what build_flat_top noted in v.top_edges it gives a cornice or a
parapet its profile, joints and drains, and the stair houses somebody can see their door and lamp;
an edge an area has dressed already is left alone. configure() sets the massing of the eight,
plant() and risers() are what the generator puts on flat roofs.

A walking player sees the edge of a roof and hardly ever what stands on it. So the work goes into the
edge; plant is an outline on the main mesh (the top view flies at 1,500 m and draws nothing else),
and louvres, fan blades and flashings on it are left out.

What is known of the eight: 25 Aberdeen St is a small Georgian Revival house of the 1890s; Audubon
Court is a U-shaped block of 1915 with five house numbers; the boathouse of 1999 is yellow-shingled
with white and red trim, has a pre-patinated copper roof 12 m high with half-round gables on all four
sides, boat bays and a balcony toward the river, and doors where the mapped footways end; 97 Bay
State Rd is of 1934, brick, seven storeys; 838 Beacon St is a shop of one storey. The rest (which
hood, which lamp, where a pipe runs) is not surveyed: ordinary parts of the type, ESTIMATE.
"""
import math

from . import kit as K

G = None

PLAIN = {
    "generic_roofs_red_paint": (140, 40, 34),       # the boathouse's trim, ESTIMATE from "red"
    "generic_roofs_curb": (92, 94, 96),             # steel rails and curbs under plant
    "generic_roofs_gap": (92, 77, 40),              # between two shingles: their yellow in shade
    "generic_roofs_new_brick": (138, 74, 60),       # the later brick in a window that was stopped up
}

A25, A19, AUD, W53 = "way/29588011", "way/29792470", "way/29680834", "way/29793580"
BS97, DWB, BS72, B838 = "way/29949141", "way/263551761", "relation/9679566", "relation/9685889"
BUILDINGS = {A25, A19, AUD, W53, BS97, DWB, BS72, B838}

RED = "generic_roofs_red_paint"
SHINGLES = (218, 184, 98)                           # yellow, ESTIMATE; the shader draws the courses
BOAT_EAVE, BOAT_RIDGE = 7.4, 12.0                   # m: the ridge is the map's height, the split an ESTIMATE
SKIN = 0.012                                        # m: its shingles stand so far off the painted wall
BOAT_OVER = 0.35                                    # m: how far its eaves stand out


class _Nowhere:
    """A mesh that keeps nothing: to ask a part for its size before there is a wall to put it on."""

    def face(self, *a, **k):
        pass
    wall = box = flat = face


def _quad(w, u0, u1, y0, y1):
    return K.Rect(u0, u1, y0, y1)


# ---- massing of the eight ------------------------------------------------------------------------

def configure(b, v):
    """Called by the generator's configure() for every volume."""
    if b.ref in (A25, AUD, W53, BS97):
        v.bands = (G.B_BRICK, G.B_BRICK)            # house windows on the ground floor too, no office front
    if b.ref in (A25, A19):
        v.cornice_on = lambda p, q: _faces(p, q, .935, .353)        # the street front; the yard wall ends in a plain parapet
        v.trim_mat = "trim_stone"
    elif b.ref == AUD:
        v.cornice_on = _court
    elif b.ref == W53:
        v.cornice_on = lambda p, q: _faces(p, q, -.14, -.99) or _faces(p, q, -.99, .14)
    elif b.ref == BS97:
        v.cornice_on = lambda p, q: _faces(p, q, -.09, -1.0)
    elif b.ref == B838:
        v.parapet = .85
        v.one_front = True                          # the yard side is no shopfront
        v.ord["low"] = True                         # one tall storey, no fascia storey over the shopfront
        v.entry_at = (.5 - .78 / 7.24, .5 + .78 / 7.24)             # the recessed entry in the middle, between two windows
    elif b.ref == DWB:
        v.top, v.levels = BOAT_EAVE - G.ROOF_UP, 2
        v.roof, v.roof_fn, v.roof_mat = "hipped", boathouse_roof, "roof_copper"
        v.open_beside = {"way/840344212"}           # the mapped roof over the boat bays: its balcony


def _faces(p, q, nx, ny, least=.8):
    n = G.right_normal(p, q)
    return n[0] * nx + n[1] * ny > least


def _court(p, q):
    """Audubon Court: the two wing ends on Park Drive and the walls of the court between them."""
    n, mid, c = G.right_normal(p, q), ((p[0] + q[0]) / 2, (p[1] + q[1]) / 2), (113.0, -214.0)
    ahead = (c[0] - mid[0]) * n[0] + (c[1] - mid[1]) * n[1]
    return n[0] * .945 + n[1] * .327 > .8 or (ahead > 0 and G.dist(mid, c) < 16)


# ---- what several of the eight share ---------------------------------------------------------------

def lines_between(faces, gaps=()):
    """The faces' walls joined round their corners, broken at the gaps [(Wall, u0, u1)] (doorways): a
    list of (plan points, closed) for sweep()."""
    out = []
    for pts, closed in K.runs(faces):
        ring = pts + pts[:1] if closed else pts
        cuts, d = [], 0.0
        for p, q in zip(ring, ring[1:]):
            L = math.dist(p, q)
            for w, u0, u1 in gaps:
                if math.dist(p, w.a) < .02 and math.dist(q, w.b) < .02:
                    cuts.append((d + u0, d + u1))
            d += L
        if not cuts:
            out.append((pts, closed))
            continue
        cuts.sort()
        ends = [0.0] + [x for c in cuts for x in c] + [d]
        parts = [K.along(ring, s0, s1) for s0, s1 in zip(ends[::2], ends[1::2]) if s1 - s0 > .05]
        if closed and len(parts) > 1 and math.dist(parts[-1][-1], parts[0][0]) < .02:
            parts[0] = parts.pop()[:-1] + parts[0]
        out += [(p, False) for p in parts]
    return out


def dress_windows(mesh, ctx, b, faces, mat="kit_white", lights=(2, 1), efforts=(2, 2, 1, 0), kind="hung", airy=.05, far=9, cool=0.0, **kw):
    """Sash, casing, sill and head for every painted window of the faces. efforts: by storey, the last
    one for all above. far: how many storeys keep plain sills and heads on the detail tier (beyond
    that the painted ones have to do). Now and then a lower sash stands open a hand's breadth; the share
    `cool` of the upper windows has an air conditioner under a raised one."""
    n = 0
    for f in faces:
        r_ = K.rng(b, f"sash{f.w.a[0]:.1f},{f.w.a[1]:.1f}")
        for s in f.storeys:
            for r in s.windows:
                q = dict(kw)
                if callable(q.get("head_mat")):
                    q["head_mat"] = q["head_mat"](s)
                e = efforts[min(s.k, len(efforts) - 1)]
                chill = s.k and r_.random() < cool
                if chill:
                    q["up"] = .43
                    K.ac_unit(mesh.close, f.w, r, d=.3, effort=1)
                elif kind == "hung" and s.k and e and r_.random() < airy:
                    q["up"] = r_.choice((.09, .14, .22))
                K.window(mesh.close, f.w, r, kind, mat=mat, lights=lights, effort=e, far=mesh.detail if s.k < far else None, **q)
                n += 1
    return n


def make_way(mesh, ctx, f, u0, u1, y0=-1.0, y1=3.3):
    """Take the painted windows between u0 and u1 out of a face, and the light behind them: the wall is
    cut out from the foot of the storey to its top and plain masonry of the same storey set in flush, so
    that no edge shows where a sheet would lie on the wall."""
    for s in f.storeys:
        gone = [r for r in s.windows if r.u1 + r.fx > u0 and r.u0 - r.fx < u1 and r.y0 < y1 and r.y1 > y0]
        found = [q for q in map(s._stones, gone) if q]
        if found:
            a, c = min(q[3] for q in found), max(q[4] for q in found)
        elif s is f.storeys[0] and y0 < 0:           # a window the generator hid behind its own door, under a plain sheet: out with both
            a = max([r.u1 + r.fx + .1 for r in s.windows if r.u < u0] + [u0 - .9])
            c = min([r.u0 - r.fx - .1 for r in s.windows if r.u > u1] + [u1 + .9])
        else:
            continue
        a, c = max(a, 0.0), min(c, f.w.L)
        if s.masonry(_Nowhere(), a, c, s.y0, s.y1) and K.cut(mesh, ctx, f.w, [K.Rect(a, c, s.y0, s.y1)]):
            s.masonry(mesh, a, c, s.y0, s.y1, 0.0)
        for r in gone:
            K.clear_lit(ctx, f.w, r.grow(.15))
            s.windows.remove(r)


def way_in(mesh, ctx, w, u, y=.14, depth=.2, reveal="trim_stone", floor="blk_granite", dark="kit_dark", far=True, hall=0, front=0.0, **kw):
    """A door standing `depth` back in a real opening of the wall. kw as for K.door(). far=False: from
    afar only the back of the opening shows, so give dark= the door's colour. hall: until when a lamp
    burns behind its glass. front: how far a skin stands off the wall w, for the reveals to begin at its
    face. Returns the Rect of the opening on the wall w."""
    r = K.door(_Nowhere(), w, u, y, **kw)
    door_here(w, u, y=y, kind="service" if kw.get("style") in ("flush", "vision") else "block", **{k: kw[k] for k in ("width", "leaves") if k in kw})
    K.clear_lit(ctx, w, r.grow(.05))
    if K.cut(mesh, ctx, w, [r]):
        back, _ = K.recess(mesh, w.out(front), r, depth + front, reveal, back=dark, floor=floor)
    else:
        back = w
    K.door(mesh.close, back, u, y, far=mesh.detail if far else None, **kw)
    if hall:
        hall_light(ctx, mesh, back, u, y, hall, **kw)
    return r


KEEP = (("lit_warm", .56), ("lit_neutral", .7))      # WINDOWS.keep in src/citylights.js: the share of lit panes the game leaves on


def burns(w, r, o, share):
    """Whether the game keeps a lit pane on: a draw by its place and width, as seedOf() and hash01() in
    src/citylights-windows.js make it. Lamps are always kept; a door's hall ought not to be dark by chance."""
    imul = lambda a, b: (a * b) & 0xffffffff
    half = lambda x, k=2: math.floor(x * k + .5)
    (x0, n0), (x1, n1) = w.at(r.u0, o), w.at(r.u1, o)
    s = imul(half((x0 + x1) / 2), 73856093) ^ imul(half(-(n0 + n1) / 2), 19349663) ^ imul(half((r.y0 + r.y1) / 2), 83492791) ^ imul(half(r.w, 4), 2246822519)
    h = imul(s ^ 0x9e3779b9, 374761393) ^ imul(91 + 0x632be5ab, 668265263) ^ imul(1, 2246822519)
    h = imul(h ^ h >> 13, 1274126177)
    h = imul(h ^ h >> 15, 2654435761)
    return (h ^ h >> 16) / 4294967296 < share - .01


def kept(w, o, downs, *ways):
    """The first of `ways` to light a door's glass, each a list of panes, of which the game keeps every pane
    on, with the lamp for it: [(Rect, material)], or None. A pane may reach in behind its frame, `downs`
    below, or end 2 cm short of it: a trifle, but the draw is another one."""
    for panes in ways:
        got = []
        for r in panes:
            cuts = [r.grow(du, down, up) for du in (0, .04, -.02) for up in (0, .04) for down in downs]
            hit = next(((q, m) for q in cuts for m, share in KEEP if burns(w, q, o, share)), None)
            if hit:
                got.append(hit)
        if panes and len(got) == len(panes):
            return got


def hall_light(ctx, mesh, w, u, y, off, width=.91, leaves=1, style="panel6", transom=0.0, fan=False, side=0.0, height=2.13, jamb=.055, o=.036, **_):
    """The hall behind the glass of a K.door() with the same measures, lit from dusk until `off` (on
    glow()'s axis). One lit pane goes over the leaves' glass and the transom, another over each sidelight:
    the game draws a room behind a pane of that size, and the frame, the stiles and the bars stand in front
    of it, by more than the 3 mm it is drawn nearer the eye. settle_lit() puts a pane on the nearest face of
    the main mesh, so the glass is on it too. A fanlight, and a pane the game would leave dark whichever way
    it is cut, glows evenly from small pieces. Panes over 1.9 m tall get a hall, the others a room: sidelights
    reach down behind the panels under them to be that."""
    W, top, lit = width * leaves + (.006 if leaves > 1 else 0), y + height, o - .008
    st, rows = K.LEAVES[style]
    glass, tall, over, sides = [], [], [], []           # what is on the main mesh; the panes to light: [Rect]
    for a, c, _, what in rows if style != "vision" else ():
        if what == "glass":
            y0, y1 = (y + .012 + q * (height - .015) / 2.13 for q in (a, c))
            tall += [K.Rect(x + st, x + width - st, y0, y1) for k in range(leaves) for x in [u - W / 2 + k * (width + .006)]]
    glass += [q.grow(-.009) for q in tall]
    if transom and not fan:
        over = [K.Rect(u - W / 2, u + W / 2, top + jamb, top + jamb + transom)]
        glass += over
        top += jamb + transom
    for s in (-1, 1) if side else ():
        a = u - W / 2 - jamb - side if s < 0 else u + W / 2 + jamb
        g0 = .72 if style not in ("alum", "entrance", "glazed", "french") else .2
        sides.append(K.Rect(a, a + side, y + g0 + .02, top))
        glass.append(sides[-1].grow(max(0, .18 - side / 2), 0))      # settle_lit() passes over what is under 0.35 m wide
    for q in glass:
        w.rect(mesh, "glass_dark", q.u0, q.u1, q.y0, q.y1, lit - .006)
    door, strips = tall + over, []
    whole = [K.Rect(min(q.u0 for q in door), max(q.u1 for q in door), min(q.y0 for q in door), max(q.y1 for q in door))] if door else []
    for downs, *ways in (((0, .03, .1), whole, door), ((.1, .2, .3, .4, .5) if sides and sides[0].y0 > y + .6 else (0, .03), sides)):
        got = kept(w, lit, downs, *ways)
        for q, lamp in got or ():
            K.glow(ctx, w, q, o=lit, mat=lamp, on=16.2, off=off)
        if not got:
            strips += ways[-1]
    if fan:                                        # strips that end behind the rim, which is .05 wide
        q, z = W / 2 + jamb - .05, W / 2 + jamb - .008
        xs = [q * math.sqrt(i / 5) for i in range(6)]
        for a, c in zip(xs, xs[1:]):
            y1 = top + jamb + math.sqrt(z * z - c * c)
            strips += [K.Rect(u + a, u + c, top + jamb + .02, y1), K.Rect(u - c, u - a, top + jamb + .02, y1)]
    for r in strips:
        if r.h > .04:
            n, k, z = math.ceil(r.w / .55), math.ceil(r.h / .55), lit + (.012 if fan and r.y0 > top else 0)
            for i in range(n * k):
                x, h = r.u0 + r.w * (i % n) / n, r.y0 + r.h * (i // n) / k
                K.glow(ctx, w, K.Rect(x, x + r.w / n, h, h + r.h / k), o=z, mat="lit_soft", on=16.2, off=off)


def door_step(mesh, w, u0, u1, y=.14, out=.45):
    """One granite step in front of a door, solid, with its nosing."""
    t = K.Wall(w.a, w.b, tops=True)
    t.box(mesh, "blk_granite", u0, u1, -.2, y - .001, 0, out, "flrt")
    K.nosings(mesh.close, w, u0, u1, [(out, y)])


def shine(ctx, w, pts, mat="lit_warm", on=16.3, off=30.5):
    """A lit quad on the glass of a lamp, lying as the glass does. pts: (u, y, o) of its corners as seen from
    in front: foot left, foot right, head right, head left."""
    if ctx.lit is not None:
        ctx.lit.face(mat, [w.P(*p) for p in pts], [(on, off)] * 4)


def lit_lantern(mesh, ctx, w, u, y, o=.2, far=True, **kw):
    """A lantern whose own panes are lit, the four that do not face the wall: between its corner bars, so
    that it is a body of light from any side and not a card in front of a dark one."""
    K.lantern(mesh.close, w, u, y, o=o, effort=2, **kw)
    if far:
        K.lantern(mesh.detail, w, u, y, h=.4, o=o - .012, effort=0, **kw)
    h = kw.get("h", .42)
    g = h * .55
    if kw.get("square"):                                 # K.lantern()'s measures: the glass at .88 of its half width, posts to .74
        a, rows, turns = h * .2, 1, (-90, 0, 90)
        reach, half = (lambda t: a * .88 + .003), (lambda t: a * .74)
    else:                                                # six sides, narrower at the foot, a corner to the street
        r, rows, turns = h * .22, 6, (-90, -30, 30, 90)      # (upright rows: the game lights parallelograms, and where two overlap they are twice as bright)
        reach, half = (lambda t: r * (.62 + .38 * t) * math.cos(math.pi / 6) + .003), (lambda t: r * (.62 + .38 * t) / 2 - .01)
    for deg in turns:
        s, c = math.sin(math.radians(deg)), math.cos(math.radians(deg))
        for k in range(rows):
            t0, t1, q = k / rows, (k + 1) / rows, half((k + .5) / rows)
            shine(ctx, w, [(u + s * reach(t) + c * x, y + g * (t - .5), o + c * reach(t) - s * x) for t, x in ((t0, -q), (t0, q), (t1, q), (t1, -q))])


def pack_lamp(mesh, ctx, w, u, y):
    """A K.wall_pack() with the light on its sloping glass."""
    K.wall_pack(mesh.close, w, u, y)
    shine(ctx, w, [(u + x, y + dy - .002, o + .003) for x, dy, o in ((-.13, -.065, .034), (.13, -.065, .034), (.13, .085, .146), (-.13, .085, .146))], "lit_neutral")


def old_door_out(mesh, ctx, v, faces, wide=1.8, high=4.4, proud=2.2):
    """Take the generic code's door, hood, canopy and step away. Returns (face, u, note) of the door."""
    if not getattr(v, "door_at", None):
        return None
    d = v.door_at.pop(0)
    p = (d["c"][0], 0.0, -d["c"][1])
    f = min(faces, key=lambda g: abs(K.on(g.w, [p])[4]) + max(0, -K.on(g.w, [p])[0], K.on(g.w, [p])[0] - g.w.L))
    u = K.on(f.w, [p])[0]
    K.clear_box(mesh, ctx, f.w, K.Rect(u - wide, u + wide, -.5, high), proud=proud)
    return f, u, d


def drain(m, w, u, y, foot=.44, over=(), mat="kit_lead", effort=None):
    """Roof water through a parapet: scupper with its leader box at the roof's height y, and the pipe
    under it down to a shoe over the base course."""
    e = K.effort_at(y - 5) if effort is None else effort
    K.scupper(m, w, u, y + .03, effort=e)
    K.downspout(m, w, u, y - .36, foot=foot, over=over, mat=mat, effort=e)


def beside(f, u, half=.15):
    """The place nearest u on the ground storey where something `half` wide to each side hangs on plain wall."""
    spans = [(a + half, c - half) for a, c in f.storeys[0].piers(.08) if c - a > 2 * half]
    return min((min(max(u, a), c) for a, c in spans), key=lambda x: abs(x - u), default=u)


def wide_piers(s, least=.5, margin=.12, keep=.3):
    """The spans of plain wall of a storey at least so wide, the ends of the wall `keep` clear."""
    return [(max(a, keep), min(c, s.w.L - keep)) for a, c in s.piers(margin) if min(c, s.w.L - keep) - max(a, keep) > least]


def services(mesh, ctx, b, f, tag, clear=(), low=True, gas=True):
    """What hangs on the back of an old brick block: electric meter with its conduit, gas meter, tap,
    louvre, a camera, vents on the upper floors. clear: [(u0, u1)] to stay out of (doors, pipes)."""
    m, r = mesh.close, K.rng(b, tag)
    spots = [(a, c) for a, c in wide_piers(f.storeys[0], .5) if not any(a < q1 and c > q0 for q0, q1 in clear)]
    r.shuffle(spots)
    if low and spots:
        a, c = spots.pop()
        u = a + .3 + r.random() * max(0, c - a - .6)
        K.electric_meter(m, f.w, u, 1.45, rise=1.3, effort=2)
        if c - a > 1.1:
            K.junction_box(m, f.w, u + (.35 if u + .5 < c else -.35), 1.55)
    if low and gas and spots:
        a, c = spots.pop()
        K.gas_meter(m, f.w, (a + c) / 2, 0.0, effort=2)
    if spots:
        a, c = spots.pop()
        K.louvre(m, f.w, K.Rect((a + c) / 2 - .25, (a + c) / 2 + .25, 2.5, 2.9), pitch=.07, depth=.03, effort=1)
        if low:
            K.hose_bib(m, f.w, a + .15, .7)
    if spots:
        a, c = spots.pop()
        K.camera(m, f.w, (a + c) / 2, 3.5, to=r.choice((-1, 1)), effort=1)
    for s in f.storeys[1:4]:
        for a, c in wide_piers(s, .5)[r.randrange(2)::2]:
            if r.random() < .6:
                K.dryer_vent(m, f.w, a + .2 + r.random() * (c - a - .4), s.y0 + r.choice((.55, 2.35)), r.choice(("kit_white", "kit_grey")), effort=1)


def base_and_course(mesh, ctx, faces, ys, gaps, base="blk_granite", trim="trim_stone", course=None, top=.44, slot=()):
    """The generic code's granite and stone bands replaced by a water table and a moulded string course,
    on the detail tier: a sweep costs no more than they did. Both stop at the gaps, and at a party
    wall that stands in the open, so their ends are shut. course: the faces with a string course, if
    not all of them. slot: walls without windows that the base goes on along (Walls)."""
    K.clear_bands(mesh, ctx, faces, -1, ys[1] + .35)
    for line, closed in lines_between(list(faces) + list(slot), gaps):
        K.sweep(mesh.detail, line, [(.07, -.2), (.07, top - .14), (.1, top - .12), (.1, top - .06), (0, top)], base, ends=True, closed=closed)
    if course or course is None:
        for line, closed in K.runs(faces if course is None else course):
            K.sweep(mesh.detail, line, K.string_profile(.24, .09, 1), trim, ys[1] - .12, ends=True, closed=closed)


def chimneys(mesh, v, mat, spots, stand=1.5):
    """Brick stacks of the days of coal fires on the roof of a block of flats, ESTIMATE from its age: the
    shaft on the main mesh, its corbelled head and clay pots close up. spots: [(Wall, u, back from it)];
    a stack makes way for what stands there."""
    y, top = v.top_edges[0]["y_roof"], v.top_edges[0]["top"]
    taken = v.__dict__.setdefault("on_roof", [])
    for i, (w, u, back) in enumerate(spots):
        p = next((q for d in (0, 1.2, -1.2, 2.4, -2.4) for q in [w.at(u + d, -back)]
                  if all(G.dist(q, t) > s + .9 for t, s in taken) and G.poly_contains(v.rings, q)), None)
        if p is None:
            continue
        pots = 2 + (i + int(abs(p[0]))) % 2
        hu = .24 * pots
        mesh.box(mat, p, w.eu, hu, .3, y, top + stand, top_mat=None)
        K.chimney_cap(mesh.close, p, w.eu, hu, .3, top + stand, mat, pots=pots, effort=1)
        taken.append((p, .9))


# ---- the edge of a flat roof --------------------------------------------------------------------------

def _wall(e):
    return K.Wall(e["a"], e["b"])


def edge_work(m, edges, seed, effort, crown=True, joint=1.5, bed=True):
    """The close-up shape of some open roof edges of one kind (records of v.top_edges): over the cornice
    box of the main mesh a crown, a drip under its soffit and a quarter round over the bed; joints
    between the stones; on a plain parapet or a metal edge its drip and its seams. seed: shifts the
    first joint, so neighbours' stones do not line up."""
    if not edges:
        return
    e0 = edges[0]
    top, soffit, lip, trim = e0["top"], e0["top"] - e0["ch"], e0["lip"], e0["trim"]
    metal = trim in ("trim_metal", "roof_metal") or e0["family"] in ("glass", "metal")
    stone = e0["cornice"] and lip >= .3 and not metal
    r = K.rng(seed, f"joints{top:.1f}")
    crowned = 0.0
    for line, closed in K.runs([_wall(e) for e in edges]):
        if stone:
            if crown:
                crowned = .16
                K.sweep(m, line, K.string_profile(.16, .07, effort), trim, top - .16, lip, closed=closed)
            K.sweep(m, line, [(-.14, 0), (-.14, -.035), (-.1, -.035), (-.1, 0)] if effort else [(-.1, -.035), (-.1, 0)], trim, soffit, lip, closed=closed, ends=False)
            if bed:
                d = .45 * lip
                K.sweep(m, line, [(0, -.24), (.025, -.24)] + [(.025 + x, -.24 + y) for x, y in K.ovolo(.2, d, max(1, effort))[1:]] + [(d + .055, -.04), (d + .055, 0)],
                        trim, soffit, closed=closed)
        else:
            K.sweep(m, line, [(-.02, .001), (-.02, -.02), (.012, -.02), (.012, .035), (0, .035)] if metal and effort else [(0, -.012), (.012, -.012), (.012, .02), (0, .02)] if effort
                    else [(.01, -.012), (.01, .03)], trim, soffit, lip, closed=closed, ends=False)
    every = 3.0 if metal else joint
    if every:
        for e in edges:
            w = _wall(e).out(lip)
            u = every * (.25 + .75 * r.random())
            while u < w.L - .2:
                w.rect(m, "kit_dark" if metal else "kit_mortar", u - .006, u + .006, soffit + .002, top - crowned - .002, .004)
                u += every


def _dressed(mesh, ctx, edges):
    """Which of the edges some area has finished already: close-up pieces stand on the top 0.7 m of at
    least half their length."""
    low = min(e["top"] for e in edges) - .75
    found = []
    for mat, p in mesh.close.prims.items():
        n0 = ctx.start["close"].get(mat, (0, 0, 0))[0]
        for i in range(n0, p.n):
            if p.pos[3 * i + 1] > low:
                found.append((p.pos[3 * i], p.pos[3 * i + 1], -p.pos[3 * i + 2]))
    done = []
    for e in edges:
        w, got = _wall(e), []
        for x, y, z in found:
            if e["top"] - .7 < y < e["top"] + .4:
                o = (x - w.a[0]) * w.n[0] + (z - w.a[1]) * w.n[1]
                if -.4 < o < 1.2:
                    got.append((x - w.a[0]) * w.eu[0] + (z - w.a[1]) * w.eu[1])
        # a sweep has corners only at its ends, a row of brackets many: what lies between counts
        done.append(bool(got) and min(max(got), w.L) - max(min(got), 0) > .5 * w.L)
    return done


def _free(ctx, b, w):
    """Whether no other footprint reaches under the edge anywhere along it."""
    return all(ctx.footprint_at(w.at(u, o), {b.ref}) is None for u in [.05, w.L - .05] + [w.L * k / 8 for k in range(1, 8)] for o in (0, .5))


def _pipes(mesh, ctx, top):
    """Whether a downspout already hangs on the building: a narrow upright face half as high as it."""
    for tier, x in (("detail", mesh.detail), ("close", mesh.close)):
        for mat, p in x.prims.items():
            v, b0, _ = ctx.start[tier].get(mat, (0, 0, 0))
            for cnt in p.polys[b0:]:
                k = 3 * v
                v += cnt
                if cnt == 4:
                    ys = p.pos[k + 1:k + 12:3]
                    if max(ys) - min(ys) > min(2.2, .4 * top):
                        xs, zs = p.pos[k:k + 12:3], p.pos[k + 2:k + 12:3]
                        if .05 < math.hypot(max(xs) - min(xs), max(zs) - min(zs)) < .16:
                            return True
    return False


def _year(b):
    t = "".join(c for c in b.tags.get("start_date", "")[:4] if c.isdigit())
    return int(t) if len(t) == 4 else None


OTHER_ROWS = {BS72, "relation/9679571", "relation/9712515"}      # the row houses closeup/rows_roofline.py leaves to others


def tops(mesh, b, ctx, vols):
    """Roof edges, drains and bulkheads of every ordinary building that nobody dressed (see the head). The
    tops of the row houses are rows_roofline's."""
    G.CLOSEUP.fronts_roofs.dress(mesh, b, ctx, vols)     # what lies and stands on the flat roofs, for the eye in the air
    if b.ref not in OTHER_ROWS and any(getattr(v, "otype", None) == "row" for v in vols):
        return
    edges = [e for v in vols for e in getattr(v, "top_edges", ()) if not e["off"] and not e.get("done")]
    edges = [e for e in edges if G.dist(e["a"], e["b"]) >= 1.0 and 2.5 < e["top"] < 45]
    if edges:
        left = [e for e, done in zip(edges, _dressed(mesh, ctx, edges)) if not done and K.open_ahead(_wall(e), ctx) >= 2.9 and _free(ctx, b, _wall(e))]
        year, kinds = _year(b), {}
        for e in left:
            w = _wall(e)
            mid = w.at(w.L / 2)
            d, q = ctx.nearest_street(mid)
            e["street"] = q is not None and d < 40 and ((q[0] - mid[0]) * w.n[0] + (q[1] - mid[1]) * w.n[1]) / max(d, 1e-6) > .5
            crown = e["street"] and (year is None or year < 1950)
            kinds.setdefault((round(e["top"], 2), round(e["ch"], 2), e["lip"], e["trim"], e["cornice"], crown), []).append(e)
        for (top, *_, crown), group in kinds.items():
            effort = (2 if top < 9 else 1 if top < 26 else 0) if crown else 1 if top < 9 else 0
            edge_work(mesh.close, group, b, effort, crown, joint=0 if top >= 26 else 1.5 if crown else 2.4)
        drains(mesh, b, ctx, vols, left)
    for v in vols:
        for h in getattr(v, "bulkheads", ()):
            bulkhead(mesh, b, ctx, v, h)


def drains(mesh, b, ctx, vols, edges):
    """Two drains on the side or rear walls of an untyped flat building that has none."""
    if len(vols) != 1 or getattr(vols[0], "otype", None) or b.ref in G.LANDMARKS or b.ref in BUILDINGS:
        return
    v = vols[0]
    area = abs(G.signed_area(v.rings[0]))
    walls = [e for e in edges if not e["street"] and G.dist(e["a"], e["b"]) > 4 and e["y_roof"] > 3 and e["top"] < 30]
    if area < 140 or not walls or v.base > .5 or e_glassy(v) or _pipes(mesh, ctx, v.top):
        return
    faces = [f for f in K.painted(mesh, ctx, ahead=False) if f.y0 < 1.0]
    r = K.rng(b, "drains")
    walls.sort(key=lambda e: -G.dist(e["a"], e["b"]))
    set_ = 0
    for e in walls[:3]:
        w = _wall(e)
        f = next((f for f in faces if math.dist(f.w.a, w.a) < .1 and math.dist(f.w.b, w.b) < .1), None)
        if f is None:
            continue
        spans = [(0.0, w.L)]
        for s in f.storeys:                          # what is clear of windows on every storey
            spans = [(max(a, c), min(z, d)) for a, z in spans for c, d in wide_piers(s, .3, .25, .35) if min(z, d) - max(a, c) > .25]
        if not spans:
            continue
        for a, c in (spans[:1] + spans[-1:] if w.L > 18 and len(spans) > 1 else [spans[0] if r.random() < .5 else spans[-1]]):
            u = (a + c) / 2 if c - a < 1 else a + .4 if r.random() < .5 else c - .4
            drain(mesh.close, w, u, e["y_roof"], foot=.1, effort=1 if e["top"] < 16 else 0)
            set_ += 1
        if set_ >= 2:
            return


def e_glassy(v):
    return G.facade_mats(v)[3] in ("glass", "metal", "modern")


def _seen_from(ctx, v, h, far=46.0):
    """The side of a bulkhead that shows over the parapet from the ground, or None: (edge, distance)."""
    best = None
    for e in getattr(v, "top_edges", ()):
        w = _wall(e)
        u = (h["c"][0] - w.a[0]) * w.eu[0] + (h["c"][1] - w.a[1]) * w.eu[1]
        back = -((h["c"][0] - w.a[0]) * w.n[0] + (h["c"][1] - w.a[1]) * w.n[1]) - h["hu"]
        if not -6 < u < w.L + 6 or back < 0:
            continue
        D = 0.0
        while D < far and ctx.footprint_at(w.at(min(max(u, 0), w.L), D + 2.0)) is None:
            D += 2.0
        if D > 6 and (h["y1"] - e["top"]) > (e["top"] - 1.7) * back / D + .5:
            if best is None or back < best[1]:
                best = (e, back)
    return best


def bulkhead(mesh, b, ctx, v, h):
    """Door, lamp, louvre, coping and vent of a stair house or lift overrun that shows from the ground."""
    if h["y1"] > 45 or not _seen_from(ctx, v, h):
        return
    m, seen = mesh.close, _wall(_seen_from(ctx, v, h)[0])
    ring = K.ring(h["c"], h["eu"], h["hu"], h["hv"])
    K.sweep(m, ring, [(0, -.1), (.05, -.1), (.05, .02), (0, .02)], "kit_lead", h["y1"], closed=True)
    side = max((K.Wall(p, q) for p, q in zip(ring, ring[1:] + ring[:1])), key=lambda w: w.n[0] * seen.n[0] + w.n[1] * seen.n[1])
    if h["kind"] == "stair":
        K.door(m, side, side.L * .4, h["y0"] + .15, .86, 2.03, style="flush", mat="kit_grey", frame_mat="kit_grey", handle="lever", metal="kit_steel", effort=1)
        K.wall_pack(m, side, side.L * .4, h["y0"] + 2.42, effort=1)
        K.louvre(m, side, K.Rect(side.L * .4 + .7, side.L * .4 + 1.15, h["y0"] + 1.5, h["y0"] + 2.0), effort=0)
        K.vent_stack(m, (h["c"][0] + h["eu"][0] * .5, h["c"][1] + h["eu"][1] * .5), h["y1"], .5, effort=0)
    else:
        K.louvre(m, side, K.Rect(side.L * .5 - .35, side.L * .5 + .35, h["y1"] - 1.0, h["y1"] - .4), effort=1)
        K.ladder(m, side, side.L - .45, h["y0"] + .3, h["y1"], effort=0)


# ---- what stands on flat roofs -------------------------------------------------------------------------

def plant(mesh, v, p, eu, su, sv, y, rng):
    """Rooftop plant centred on the plan point p, half sizes su along eu and sv across. Under 30 m an air
    handler on rails with an intake hood at one end and a duct down at the other; higher up a plant
    room with a cooling tower beside it. Main mesh: seen from above and against the sky."""
    w = K.at_point(p, eu, tops=True)
    if v.top >= 30 and su >= 3.2 and sv >= 1.7:
        cut = su - 3.0
        if cut > 1.2:
            w.box(mesh, "mech", -su, cut, y, y + 2.7, -sv, sv, "flrk")
            w.box(mesh, "trim_metal", -su - .06, cut + .06, y + 2.7, y + 2.85, -sv - .06, sv + .06, "flrkt")
        c = w.at((max(cut, -su) + .5 + su) / 2, 0)
        K.cooling_tower(mesh, c, eu, y + .02, (2.4, min(2.4, 2 * sv - .2)), 2.6, effort=0)
        return
    h = min(2.2, .9 + .35 * min(su, sv) + .5 * rng.random())
    body = su - .5                                      # the hood and the duct take what is left at the ends
    w.box(mesh, "generic_roofs_curb", -body + .1, body - .1, y, y + .22, -sv + .15, sv - .15, "flrk")
    w.box(mesh, "mech", -body, body, y + .22, y + .22 + h, -sv, sv, "flrkt")
    a, z = min(.7 * sv, 1.0), y + .22 + h
    w.slab(mesh, "mech", [(-body, z - .15), (-su, z - .75), (-body, z - .75)], -a, a)          # the intake hood
    w.face(mesh, "mech", [(-body, z - .75, -a), (-su, z - .75, -a), (-body, z - .15, -a)][::-1])
    w.box(mesh, "duct" if "duct" in G.MAT_INDEX else "kit_steel", body, su, y, y + .22 + h * .7, -.3, .3, "flrkt")


def risers(m, v, rings, y, taken, count):
    """Boxed exhaust risers with a rain cap a few metres behind the parapet, high enough to show over it
    from across the street: what keeps a flat roof from ending in a ruled line. ESTIMATE, common over
    kitchens and bathrooms."""
    v.on_roof = taken
    edges = [e for e in getattr(v, "top_edges", ()) if G.dist(e["a"], e["b"]) > 4.5]
    if not edges or y > 28 or y < 5 or getattr(v, "rail", False):
        return
    r = K.rng(v.key, "risers")
    for _ in range(count):
        for _try in range(8):
            e = r.choice(edges)
            w, back = _wall(e), .3 + 1.6 + r.random() * 1.2
            p = w.at(w.L * (.15 + .7 * r.random()), -back)
            if G.poly_contains(rings, p) and G.min_edge_dist(rings, p) > 1.2 and all(G.dist(p, q) > s + .9 for q, s in taken):
                break
        else:
            continue
        h = min(2.7, e["top"] - y + .55 + (e["top"] - 1.7) * back / 40)
        t, a = K.at_point(p, w.eu, tops=True), r.choice((.2, .25, .3))
        t.box(m, "kit_steel", -a, a, y, y + h, -a, a, "flrk")
        t.box(m, "kit_steel", -a - .09, a + .09, y + h + .12, y + h + .17, -a - .09, a + .09, "flrktb")
        t.box(m, "kit_dark", -a + .06, a - .06, y + h, y + h + .12, -a + .06, a - .06, "flrk")
        taken.append((p, .8))


# ---- the eight buildings --------------------------------------------------------------------------------

def finish(mesh, b, ctx, vols, top):
    _doors.clear()
    {A25: aberdeen_25, A19: aberdeen_19, AUD: audubon, W53: worthington, BS97: bay_state_97, DWB: boathouse, BS72: bay_state_rear, B838: beacon_838}[b.ref](mesh, b, ctx, vols)
    if b.ref == BS72:
        return                                             # row houses keep no list: with the yard door alone in it, that would pass for the street door
    v = vols[0]
    v.door_at = [d for d in getattr(v, "door_at", None) or () if all(G.dist(d["c"], n["c"]) > .9 for n in _doors)] + _doors[:]


_doors = []


def door_here(w, u, width=.91, leaves=1, y=.14, high=2.13, kind="block", **_):
    """Note a door for v.door_at, in the form the generic code uses (G.door_note), main doors first."""
    c = w.at(u)
    _doors.append({"edge": {"a": w.a, "b": w.b, "L": w.L, "n": w.n}, "c": c, "n": w.n, "hw": width * leaves / 2, "y0": y, "y1": y + high, "kind": kind})


def start(mesh, b, ctx, vols, least=1.2):
    """The reachable faces, best street front first, with the generic trim round their windows gone."""
    faces = K.street_faces(K.painted(mesh, ctx), ctx, b, least)
    K.clear_windows(mesh, ctx, faces)
    return faces


def finish_edges(mesh, b, v, crown=2, plain=1, joint=1.5):
    """The roof edges of one of the eight, cornice walls and plain ones, at a higher effort than tops()."""
    live = [e for e in getattr(v, "top_edges", ()) if G.dist(e["a"], e["b"]) > .6]
    for boxed in (True, False):
        some = [e for e in live if e["cornice"] == boxed]
        edge_work(mesh.close, some, b, crown if boxed else plain, joint=joint)
        for e in some:
            e["done"] = True


def aberdeen_25(mesh, b, ctx, vols):
    """25 and 23 Aberdeen St: two front doors side by side under one entablature."""
    v, m = vols[0], mesh.close
    faces = start(mesh, b, ctx, vols)
    front, rear = faces[0], faces[1]
    ys = front.ys
    f, u, _ = old_door_out(mesh, ctx, v, faces)
    w, hw, head = f.w, 1.16, 3.02
    make_way(mesh, ctx, f, u - hw, u + hw)
    hole = K.Rect(u - hw, u + hw, .14, head)
    K.clear_lit(ctx, w, hole)
    K.cut(mesh, ctx, w, [hole])
    back, _ = K.recess(mesh, w, hole, .16, "kit_white", "kit_white", floor="blk_granite")       # a panelled wooden frontispiece
    paint = "kit_black"
    for s, hand in ((-1, "l"), (1, "r")):
        r = K.door(m, back, u + s * .6, .14, .88, style="panel6", mat=paint, transom=0.0, fan=True, hand=hand, slot=True, far=mesh.detail)
        door_here(w, u + s * .6, .88)
        hall_light(ctx, mesh, back, u + s * .6, .14, 30.6, width=.88, style="panel6", fan=True)
        K.mould(m, back, r.u0 + .0, r.u1 - .0, .14 + 2.13 + .055, "round", [(0, 0), (0, .05), (.05, .05), (.05, 0)], "kit_white", effort=1)
    K.pilaster(m, back, u, .14, head, width=.2, d=.07, mat="kit_white", base=.18, cap=.14, effort=2)
    for s in (-1, 1):
        K.pilaster(m, w, u + s * (hw + .13), .14, head, width=.28, d=.12, mat="kit_white", base=.24, cap=.2, effort=2)
        w.box(mesh.detail, "kit_white", u + s * (hw + .14) - .12, u + s * (hw + .14) + .12, .14, head, 0, .09, "flr")
    a, c = u - hw - .32, u + hw + .32
    w.box(mesh.detail, "kit_white", a, c, head, head + .5, 0, .13, "flrb")
    K.sweep(m, w.returns(a, c, .15), K.stack(K.step(0, .1), K.step(.02), K.step(0, .22), K.step(-.02)), "kit_white", head, ends=False)
    K.sweep(m, w.returns(a, c, .15), K.cornice_profile(.24, .2, 2), "kit_white", head + .3, ends=False)
    K.dentils(m, w.returns(a, c, .15), head + .36, "kit_white", h=.05, width=.04, d=.05, pitch=.08, effort=1)
    for s, n in ((-1, "23"), (1, "25")):
        K.numerals(m, w, u + s * .6, head + .21, n, h=.13, mat="kit_black", o=.176)
    door_step(mesh, w, u - hw - .34, u + hw + .34)
    for s in (-1, 1):
        lit_lantern(mesh, ctx, w, u + s * (hw + .62), 2.2)
    K.intercom(m, w, u + hw + .48, 1.4, buttons=(1, 3), mat="kit_brass")
    dress_windows(mesh, ctx, b, [front], head_kind="key", head_h=.26, head_d=.085, sill_d=.1)
    clear = back_of_house(mesh, b, ctx, v, rear, "25rear")
    dress_windows(mesh, ctx, b, [rear], efforts=(2, 1, 1), far=0, cool=.2, head_kind="segmental", head_mat=lambda s: s.brick(), head_h=.2, head_d=.02, sill_d=.08)
    side = party_walls(v, 8)
    south, slot = sorted(side, key=lambda w: w.n[1])                   # south the map has a house and the model none; north is a slot a metre wide
    bare, slot = open_party_wall(mesh, v, south), open_party_wall(mesh, v, slot)
    base_and_course(mesh, ctx, [front, rear], ys, [(w, u - hw - .3, u + hw + .3), (rear.w, clear[0][0] + .28, clear[0][1] - .28)], course=[front], slot=[slot])
    # the top: dentils under the bed moulding on the street front, a plain brick parapet at the back
    e = next(e for e in v.top_edges if e["cornice"])
    soffit = e["top"] - e["ch"]
    K.sweep(m, front.w, K.stack(K.step(.05), K.step(0, .16), K.step(-.05)), "trim_stone", soffit - .4)
    K.dentils(m, front.w, soffit - .26, "trim_stone", h=.1, width=.075, d=.06, pitch=.15, out=.05, effort=1)
    K.sweep(m, front.w, K.string_profile(.12, .05, 1), "trim_stone", soffit - .78)
    bare_side(mesh, b, bare, ys, v.top_edges[-1]["top"] - v.top_edges[-1]["ch"], [v.top_edges[-1]["deep"] + south.L * t for t in (.27, .7)])
    finish_edges(mesh, b, v)
    chimneys(mesh, v, front.storeys[0].brick(), [(w, w.L * t, .5) for w in side for t in (.27, .7)])


def party_walls(v, least):
    """The walls of a volume that stand against a neighbour, at least so long."""
    r = v.rings[0]
    return [w for w in (K.Wall(r[i], r[(i + 1) % len(r)]) for i, e in enumerate(v.edges[0]) if e[2]) if w.L > least]


def open_party_wall(mesh, v, w):
    """The parapet of a party wall whose neighbour the model leaves out, so that it stands in the open: the
    brick goes up between the parapets at its two ends, under the coping of the yard wall. The generator
    stops such a wall at the roof. w: from party_walls(). Before finish_edges(), which finishes it too."""
    e = next(e for e in v.top_edges if not e["cornice"])
    y, top = e["y_roof"], e["top"]
    w = K.Wall(w.at(-e["deep"], -G.SHARED_INSET), w.at(w.L + e["deep"], -G.SHARED_INSET))
    back = w.out(-e["deep"])
    w.rect(mesh, "wall_brick", 0, w.L, y, top - e["ch"], 0)
    w.box(mesh, e["trim"], -e["lip"], w.L, top - e["ch"], top, 0, e["lip"], "flrb")
    mesh.face(e["trim"], [(x, top, -n) for x, n in (w.at(-e["lip"], e["lip"]), w.at(w.L, e["lip"]), back.at(w.L), back.at(-e["lip"]))])
    mesh.wall("wall_brick", back.b, back.a, y, top)
    v.top_edges.append({**e, "a": w.a, "b": w.b, "ends": (0, 0), "party": (0, 0), "done": False})
    return w


def bare_side(mesh, b, w, ys, top, flues):
    """What shows on such a wall: the breasts under its chimneys, half a brick proud, windows bricked up long
    ago, the tie plates of the floors, cement along its foot. The parts are the contract's for bare party
    walls, their places an ESTIMATE. flues: the chimneys' places along w."""
    m, r = mesh.close, K.rng(b, "bare")
    old, new = "wall_brick", "generic_roofs_new_brick"
    half, taken = .66, [(u - .66, u + .66) for u in flues]
    for u in flues:
        w.bracket(mesh, old, [(0, -.2), (.11, -.2), (.11, top - .34), (0, top - .12)], u - half, u + half)
    for a, c in w.spans(taken):
        K.sweep(m, w.part(a, c), [(.02, -.2), (.02, .5), (0, .54)], "trim_concrete", ends=False)
    free = w.spans([(a - .35, c + .35) for a, c in taken], .5, w.L - .5, 1.6)
    for i, (a, c) in enumerate(free):
        for k in range(1, len(ys) - 1):                    # a window or two in each column between them
            if (i + k) % 3 == 2 and i:
                continue
            u, h = a + (c - a) * (.36 if i % 2 else .6), min(1.7, ys[k + 1] - ys[k] - 1.35)
            q = K.Rect(u - .45, u + .45, ys[k] + .85, ys[k] + .85 + h)
            K.bricked_up(m, w, q, new, effort=2 if k < 2 else 1)
            w.rect(mesh.detail, new, q.u0, q.u1, q.y0, q.y1, .006)
            w.box(mesh.detail, "trim_stone", q.u0 - .08, q.u1 + .08, q.y0 - .095, q.y0 - .005, 0, .048, "f")
            K.head(m, w, q, "segmental", old, h=.22, d=.02, rise=.14, fill=new, effort=1)
        for y in ys[1:-1]:
            n = max(1, round((c - a) / 2.6))
            for j in range(n):
                K.anchor_plate(m, w, a + (c - a) * (j + .5) / n, y - .1, effort=1)
    for (a, c), y in zip(free, (ys[1] - .75, ys[2] - .75, ys[1] - .75)):
        K.dryer_vent(m, w, a + .3 + .4 * r.random(), y, r.choice(("kit_white", "kit_grey")), effort=1)


def back_of_house(mesh, b, ctx, v, f, tag, reveal=None, pipe=None):
    """A rear wall of flats: a steel door with its lamp in place of one window, a drain at one end, meters.
    reveal: what lines the door's opening, if not the wall's brick. pipe: the drain's place along the wall,
    if not on the first pier of the ground storey."""
    m, w = mesh.close, f.w
    y_roof = v.top_edges[0]["y_roof"]
    rs = f.storeys[0].windows
    r0 = rs[-2] if len(rs) > 2 else rs[-1]
    u = r0.u
    make_way(mesh, ctx, f, u - .3, u + .3)
    r = way_in(mesh, ctx, w, u, .14, .16, reveal or f.storeys[0].brick(), width=.91, style="vision", mat="kit_grey", frame_mat="kit_grey", handle="lever", metal="kit_steel", kick=True, closed_by=True)
    K.head(m, w, r, "soldier", f.storeys[0].brick(), .22, effort=2)
    door_step(mesh, w, r.u0 - .25, r.u1 + .25, out=.4)
    pack_lamp(mesh, ctx, w, u, r.y1 + .5)
    clear = [(r.u0 - .3, r.u1 + .3)]
    piers = wide_piers(f.storeys[0], .3, .2, .3)
    u = piers[0][0] + .25 if pipe is None else pipe
    drain(m, w, u, y_roof, effort=1)
    clear.append((u - .3, u + .3))
    services(mesh, ctx, b, f, tag, clear)
    return clear


def aberdeen_19(mesh, b, ctx, vols):
    """19 and 21 Aberdeen St: buff brick, two plain doors in one stone case."""
    v, m = vols[0], mesh.close
    faces = start(mesh, b, ctx, vols, .7)
    north = max(faces, key=lambda f: f.w.L)            # a house stands close to it on the map; the model has none, so it is in full view
    front, rear = (f for f in faces if f is not north)
    ys = front.ys
    f, u, _ = old_door_out(mesh, ctx, v, faces)
    w = f.w
    make_way(mesh, ctx, f, u - 1.3, u + 1.3)
    rs = []
    for s, hand in ((-1, "l"), (1, "r")):
        rs.append(way_in(mesh, ctx, w, u + s * .64, .14, .2, width=.91, style="half", mat="kit_oak", frame_mat="kit_black", transom=.4, hand=hand, slot=True, hall=31.0))
    a, c, head = rs[0].u0, rs[1].u1, rs[0].y1
    for x0, x1 in ((a - .18, a), (rs[0].u1, rs[1].u0), (c, c + .18)):
        for t, d in ((m, .1), (mesh.detail, .085)):
            w.box(t, "trim_stone", x0, x1, .14, head, 0, d, "flr")
    K.moulding(m, w.returns(a - .2, c + .2, .1), K.stack(K.step(.015), K.step(0, .3), K.step(.05), K.step(0, .05), K.step(.03, .04), K.step(0, .05), K.step(-.1)), head, "trim_stone", every=0, ends=False)
    w.box(m, "trim_stone", a - .18, c + .18, head, head + .3, 0, .1, "b")
    w.box(mesh.detail, "trim_stone", a - .2, c + .2, head, head + .43, 0, .085, "flrb")
    for r, n in zip(rs, ("19", "21")):
        K.numerals(m, w.out(-.2), r.u, head - .25, n, h=.14, mat="kit_brass", o=.05)
    door_step(mesh, w, a - .3, c + .3)
    lit_lantern(mesh, ctx, w, (rs[0].u1 + rs[1].u0) / 2, head + .78, square=True)
    K.intercom(m, w, c + .32, 1.4, buttons=(2, 3))
    K.letter_boxes(m, w, a - .62, 1.35, 3, 2)
    dark = "kit_black"
    dress_windows(mesh, ctx, b, [front], mat=dark, lights=(2, 1), head_kind="flat", head_h=.24, head_d=.065, sill_d=.09)
    clear = back_of_house(mesh, b, ctx, v, rear, "19rear")
    dress_windows(mesh, ctx, b, [rear], mat=dark, lights=(2, 1), efforts=(2, 1, 1), far=0, cool=.2, head_kind="soldier", head_mat=lambda s: s.brick(), head_h=.2, head_d=.012, sill_d=.08)
    dress_windows(mesh, ctx, b, [north], mat=dark, lights=(2, 1), efforts=(2, 1, 1), far=1, cool=.1, head_kind="soldier", head_mat=lambda s: s.brick(), head_h=.2, head_d=.012, sill_d=.08)
    slot = [open_party_wall(mesh, v, q) for q in party_walls(v, 8)]    # a metre from the house beside it: in sight from both ends
    base_and_course(mesh, ctx, [front, rear, north], ys, [(w, a - .2, c + .2), (rear.w, clear[0][0] + .28, clear[0][1] - .28)], course=[front, north], slot=slot)
    x = (north.storeys[0].piers()[2][0] + north.storeys[0].piers()[2][1]) / 2
    drain(m, north.w, x, v.top_edges[0]["y_roof"], over=[(ys[1] - .12, ys[1] + .12, .1)], effort=1)
    services(mesh, ctx, b, north, "19north", [(x - .3, x + .3)], low=False)
    finish_edges(mesh, b, v)
    chimneys(mesh, v, front.storeys[0].brick(), [(north.w, north.w.L * t, .75) for t in (.3, .68)])


AUD_NUMBERS = ("514", "516", "518", "520", "522")    # the five addresses are published, their order here is an ESTIMATE


def audubon(mesh, b, ctx, vols):
    """Audubon Court: five houses round a court, each with its own front door."""
    v, m = vols[0], mesh.close
    faces = start(mesh, b, ctx, vols)
    old_door_out(mesh, ctx, v, faces)
    ys = faces[0].ys
    inner = [f for f in faces if _court(f.w.a, f.w.b)]
    outer = [f for f in faces if f not in inner]
    ends = sorted((f for f in inner if f.w.n[0] > .8 and f.w.L > 12), key=lambda f: f.w.a[1])                  # south wing, north wing
    back = max((f for f in inner if f.w.n[0] > .8 and f not in ends), key=lambda f: -f.w.at(f.w.L / 2)[0])
    south, north = (max((f for f in inner if s * f.w.n[1] > .8), key=lambda f: -f.w.at(f.w.L / 2)[0]) for s in (1, -1))
    gaps = []
    for f, n in zip((ends[0], south, back, north, ends[1]), AUD_NUMBERS):
        w, rs = f.w, f.storeys[0].windows
        u = min(rs, key=lambda r: abs(r.u - w.L / 2)).u if rs else w.L / 2       # in the place of a window
        make_way(mesh, ctx, f, u - .35, u + .35)
        r = way_in(mesh, ctx, w, u, .14, .22, width=.95, style="half9", mat="kit_green", frame_mat="kit_white", transom=.38, handle="lever", metal="kit_brass", kick=True, closed_by=True, hall=31.0)
        top = K.door_case(m, w, r, "hood", "trim_stone", width=.17, d=.13, effort=2)
        K.door_case(mesh.detail, w, r.grow(.004, 0, .004), "plain", "trim_stone", width=.16, d=.11, effort=0)
        w.box(mesh.detail, "trim_stone", r.u0 - .23, r.u1 + .23, top - .19, top - .01, 0, .22, "fb")
        K.numerals(m, w.out(-.22), u, r.y1 - .24, n, h=.14, mat="kit_brass", o=.05)
        door_step(mesh, w, r.u0 - .32, r.u1 + .32)
        lit_lantern(mesh, ctx, w, u, top + .42)
        K.intercom(m, w, beside(f, r.u1 + .34, .12), 1.4, buttons=(2, 5))
        if f is back:                                                  # the residence life office is in this house: a plain blank plate
            x = beside(f, r.u0 - .5, .22)
            K.sign_panel(m, w, K.Rect(x - .2, x + .2, 1.35, 1.7), "kit_bronze", "kit_brass", .03)
        gaps.append((w, r.u0 - .17, r.u1 + .17))
    dress_windows(mesh, ctx, b, inner, efforts=(2, 2, 1), far=2, head_kind="flat", head_h=.24, head_d=.065, sill_d=.1)
    dress_windows(mesh, ctx, b, outer, efforts=(2, 1, 1), far=0, cool=.06, head_kind="soldier", head_mat=lambda s: s.brick(), head_h=.22, head_d=.012, sill_d=.08)
    base_and_course(mesh, ctx, faces, ys, gaps)
    finish_edges(mesh, b, v)
    e = v.top_edges[0]
    y_roof, soffit = e["y_roof"], next(e["top"] - e["ch"] for e in v.top_edges if e["cornice"])
    over = [(ys[1] - .12, ys[1] + .12, .1)]
    # the court: a lamp on each long wall, pipes in its corners, a louvre pair, a tap, two cameras
    for f in (south, north):
        w = f.w
        for t in (.12, .88):
            a, c = min(wide_piers(f.storeys[0], .4), key=lambda p: abs((p[0] + p[1]) / 2 - t * w.L))
            lit_lantern(mesh, ctx, w, (a + c) / 2, 3.0)
    for f in (south, back, north) + tuple(f for f in inner if f.w.n[0] > .8 and f.w.L < 7):
        w = f.w
        K.downspout(m, w, .32, soffit - .3, foot=.44, over=over, hopper=True, mat="kit_lead", effort=1)
    a, c = wide_piers(back.storeys[0], .5)[0]
    K.louvre(m, back.w, K.Rect(a + .1, a + .5, 2.5, 2.95), pitch=.07, depth=.03, effort=2)
    for f, t in ((south, 1), (north, -1)):
        ps = wide_piers(f.storeys[0], .5)
        a, c = ps[1]
        K.hose_bib(m, f.w, a + .25, .7)
        a, c = ps[-2]
        K.camera(m, f.w, (a + c) / 2, 3.7, to=t)
    # on the end of the south wing: the sprinkler connection with its bell
    f = ends[0]
    a, c = wide_piers(f.storeys[0], .5)[-2]
    K.sprinkler_connection(m, f.w, (a + c) / 2, .8)
    K.alarm_bell(m, f.w, (a + c) / 2, 2.75)
    # outside: drains, meters and vents on the walls nobody enters by; a stack for each house
    long_ = sorted((f for f in outer if f.w.L > 8), key=lambda f: -f.w.L)
    chimneys(mesh, v, back.storeys[0].brick(), [(f.w, f.w.L * t, .8) for f, t in zip(long_, (.3, .62, .4, .6, .5))])
    for i, f in enumerate(long_):
        ps = wide_piers(f.storeys[0], .3, .2, .3)
        clear = []
        for a, c in ([ps[0], ps[-1]] if f.w.L > 15 else [ps[i % 2 - 1 if i % 2 == 0 else 0]]):
            u = (a + c) / 2 if c - a < .8 else a + .35
            drain(m, f.w, u, y_roof, over=over, effort=1)
            clear.append((u - .3, u + .3))
        services(mesh, ctx, b, f, f"out{i}", clear, low=i < 4, gas=i % 2 == 0)


def worthington(mesh, b, ctx, vols):
    """53 Worthington Rd: a small free-standing block of flats (use and storeys not surveyed)."""
    v, m = vols[0], mesh.close
    faces = start(mesh, b, ctx, vols)
    f, u, _ = old_door_out(mesh, ctx, v, faces)
    front = f
    ys = f.ys
    w = f.w
    make_way(mesh, ctx, f, u - .8, u + .8)
    r = way_in(mesh, ctx, w, u, .14, .2, width=.95, style="panel4", mat="kit_door_blue", frame_mat="kit_white", transom=.4, side=.32, slot=True, hall=30.8)
    top = K.door_case(m, w, r, "architrave", "trim_stone", width=.18, d=.12, effort=2, far=mesh.detail)
    K.sweep(m, w.returns(r.u0 - .24, r.u1 + .24, .1), K.cornice_profile(.18, .14, 2), "trim_stone", top, ends=False)
    w.box(m, "trim_stone", r.u0 - .24, r.u1 + .24, top, top + .02, 0, .1, "b")
    K.numerals(m, w.out(-.2), u, r.y1 - .25, "53", h=.14, mat="kit_brass", o=.05)
    door_step(mesh, w, r.u0 - .3, r.u1 + .3)
    for s in (-1, 1):
        lit_lantern(mesh, ctx, w, u + s * (r.w / 2 + .5), 2.25)
    K.intercom(m, w, r.u1 + .32, 1.4, buttons=(1, 4))
    west = min(faces, key=lambda g: g.w.n[0])
    rear = max(faces, key=lambda g: g.w.n[1])
    east = max(faces, key=lambda g: g.w.n[0])
    gaps = [(w, r.u0 - .18, r.u1 + .18)]
    # the service door in the middle of the back
    rw = rear.w
    make_way(mesh, ctx, rear, rw.L / 2 - .4, rw.L / 2 + .4)
    q = way_in(mesh, ctx, rw, rw.L / 2, .14, .16, rear.storeys[0].brick(), width=.95, style="flush", mat="kit_grey", frame_mat="kit_grey", handle="lever", metal="kit_steel", kick=True, closed_by=True)
    door_step(mesh, rw, q.u0 - .25, q.u1 + .25, out=.4)
    K.head(m, rw, q, "soldier", rear.storeys[0].brick(), .22, effort=2)
    pack_lamp(mesh, ctx, rw, rw.L / 2, q.y1 + .5)
    gaps.append((rw, q.u0 - .02, q.u1 + .02))
    dress_windows(mesh, ctx, b, [front, west], head_kind="splayed", head_mat=lambda s: s.brick(), head_h=.24, head_d=.02, sill_d=.09)
    dress_windows(mesh, ctx, b, [rear, east], efforts=(2, 1, 1), far=0, cool=.14, head_kind="soldier", head_mat=lambda s: s.brick(), head_h=.22, head_d=.012, sill_d=.08)
    base_and_course(mesh, ctx, faces, ys, gaps)
    finish_edges(mesh, b, v)
    y_roof = v.top_edges[0]["y_roof"]
    over = [(ys[1] - .12, ys[1] + .12, .1)]
    for f in (east, rear):
        a, c = wide_piers(f.storeys[0], .3, .2, .3)[0 if f is rear else -1]
        x = a + .3
        drain(m, f.w, x, y_roof, over=over, effort=1)
        services(mesh, ctx, b, f, "side" + str(f is rear), [(x - .3, x + .3), (rw.L / 2 - 1, rw.L / 2 + 1) if f is rear else (0, 0)], gas=f is rear)
    for a, c in wide_piers(west.storeys[0], .5)[1::3]:
        K.dryer_vent(m, west.w, (a + c) / 2, 3.6, "kit_white", effort=1)
    chimneys(mesh, v, front.storeys[0].brick(), [(east.w, east.w.L * .36, .8)])


def bay_state_97(mesh, b, ctx, vols):
    """97 Bay State Rd, 1934: seven storeys of brick, a glazed pair of doors under a flat canopy. No
    letters and no crest on it."""
    v, m = vols[0], mesh.close
    faces = start(mesh, b, ctx, vols)
    f, u, _ = old_door_out(mesh, ctx, v, faces, wide=2.4, high=5.45, proud=2.6)     # to the top of the old canopy's rods
    front, w, ys = f, f.w, f.ys
    make_way(mesh, ctx, f, u - 1.0, u + 1.0)
    r = way_in(mesh, ctx, w, u, .14, .25, width=.95, leaves=2, style="glazed", mat="kit_bronze", frame_mat="kit_bronze", transom=.5, handle="pull", metal="kit_brass", kick=True, closed_by=True, bars=(1, 1), hall=31.0)
    K.door_case(m, w, r, "blocks", "trim_stone", width=.2, d=.12, effort=1, far=mesh.detail)
    t = K.Wall(w.a, w.b, tops=True)
    K.canopy(mesh, t, r.u0 - .5, r.u1 + .5, 3.36, 1.55, .18, "trim_metal", edge="kit_bronze", rods=2, rise=.72, rod_mat="kit_bronze", lamps=3, ctx=ctx, small=m, effort=2)
    door_step(mesh, w, r.u0 - .35, r.u1 + .35, out=.5)
    for s in (-1, 1):
        lit_lantern(mesh, ctx, w, u + s * (r.w / 2 + .5), 2.2, mat="kit_bronze")
    K.sign_panel(m, w, K.Rect(r.u1 + .72, r.u1 + 1.12, 1.35, 1.65), "kit_bronze", "kit_brass", .03)
    K.intercom(m, w, r.u1 + .5, 1.3, buttons=(1, 3), mat="kit_brass")
    K.numerals(m, w.out(-.25), u, r.y1 - .3, "97", h=.16, mat="kit_brass", o=.05)
    rear = max(faces, key=lambda g: g.w.n[1])
    alley = max((g for g in faces if g not in (front, rear)), key=lambda g: g.w.L)
    dress_windows(mesh, ctx, b, [front], efforts=(2, 2, 1, 1, 0), far=4, head_kind="key", head_h=.24, head_d=.06, sill_d=.1)
    gaps = [(w, r.u0 - .25, r.u1 + .25)]
    rw, rs = rear.w, rear.storeys[0].windows
    q0 = rs[len(rs) // 2]
    make_way(mesh, ctx, rear, q0.u - .3, q0.u + .3)
    q = way_in(mesh, ctx, rw, q0.u, .14, .16, rear.storeys[0].brick(), width=.95, leaves=1, style="vision", mat="kit_grey", frame_mat="kit_grey", handle="lever", metal="kit_steel", kick=True, closed_by=True)
    K.head(m, rw, q, "soldier", rear.storeys[0].brick(), .22, effort=2)
    door_step(mesh, rw, q.u0 - .25, q.u1 + .25, out=.4)
    pack_lamp(mesh, ctx, rw, q0.u, q.y1 + .5)
    gaps.append((rw, q.u0 - .02, q.u1 + .02))
    rest = [g for g in faces if g is not front]
    dress_windows(mesh, ctx, b, rest, efforts=(2, 1, 1, 1, 0), far=0, cool=.07, head_kind="soldier", head_mat=lambda s: s.brick(), head_h=.22, head_d=.012, sill_d=.08)
    base_and_course(mesh, ctx, faces, ys, gaps)
    # a second band under the top storey of the street front, as blocks of the thirties have it
    K.moulding(m, w, K.string_profile(.2, .07, 1), ys[-2] - .1, "trim_stone", every=1.5, effort=1)
    finish_edges(mesh, b, v, crown=1, plain=0)
    y_roof = v.top_edges[0]["y_roof"]
    over = [(ys[1] - .12, ys[1] + .12, .1)]
    ps = wide_piers(alley.storeys[0], .3, .2, .3)
    clear = []
    for a, c in (ps[1], ps[-2]):
        x = (a + c) / 2
        drain(m, alley.w, x, y_roof, over=over, effort=0)
        K.downspout(m, alley.w, x, 9.0, foot=.44, over=over, mat="kit_lead", effort=1)
        clear.append((x - .3, x + .3))
    services(mesh, ctx, b, alley, "alley", clear)
    services(mesh, ctx, b, rear, "rear", [(q.u0 - .3, q.u1 + .3)], gas=False)


def stepped_gable(mesh, ctx, w, y):
    """The stepped gable the row type puts on this house's parapet, whose roof edge is ours to finish: joints
    and a drip on the three copings, a stone roundel in the brick. w: the street front; y: the parapet's top.
    The roundel is an ESTIMATE, ordinary on such gables."""
    m, caps = mesh.close, []

    def look(mat, pts):
        u0, u1, y0, y1, o0, o1 = K.on(w, pts)
        if mat == "trim_stone" and y0 > y + .3 and o1 - o0 < .01 < y1 - y0 and u1 - u0 > 1 and o0 > .1:
            caps.append((u0, u1, y0, y1, o1))
        return False
    K.take(mesh, ctx, look, "main")
    caps.sort(key=lambda c: c[2])
    for u0, u1, y0, y1, o in caps:
        n = max(2, round((u1 - u0) / .95))
        for i in range(1, n):
            w.rect(m, "kit_mortar", u0 + (u1 - u0) * i / n - .006, u0 + (u1 - u0) * i / n + .006, y0 + .002, y1 - .002, o + .003)
        w.box(m, "trim_stone", u0, u1, y0 - .03, y0, o - .035, o - .005, "flrb")
    if len(caps) > 1:
        (u0, u1, _, low, o), (_, _, high, *_) = caps[:2]
        K.ornament(m, w.out(o - .09), (u0 + u1) / 2, (low + high) / 2, .56, "roundel", mat="trim_stone", effort=1)      # the brick stands .09 behind its coping


def bay_state_rear(mesh, b, ctx, vols):
    """The row house between 70 and 74 Bay State Rd: its yard wall and the gable over its front, which is
    the row type's own."""
    v, m = vols[0], mesh.close
    faces = K.street_faces(K.painted(mesh, ctx), ctx, b)
    front = next((e for e in v.top_edges if G.right_normal(e["a"], e["b"])[1] > .7), None)
    if front:
        stepped_gable(mesh, ctx, _wall(front), front["top"])
    rear = [f for f in faces if f.w.n[1] < -.7]
    if not rear:
        return
    f = max(rear, key=lambda g: g.w.L)
    low, door = f.storeys[0], sorted(f.storeys[0].windows, key=lambda r: r.u)[-2:][:1]         # the basement: barred windows, as next door
    barred = [r for r in low.windows if r not in door]
    low.windows[:] = door                                 # the door takes the place of this one; the others keep what the row type gave them
    K.clear_windows(mesh, ctx, rear)
    low.windows[:] = sorted(door + barred, key=lambda r: r.u)
    K.take(mesh, ctx, lambda mat, pts: mat == G.BUILDING_CLUTTER_PIPE and -.1 < K.on(f.w, pts)[4] and K.on(f.w, pts)[5] < .5
           and -.1 < K.on(f.w, pts)[0] and K.on(f.w, pts)[1] < f.w.L + .1)         # the plain rain pipe, and the riser of the meters that go below
    clear = back_of_house(mesh, b, ctx, v, f, "72rear", reveal="kit_grey", pipe=.25)          # the wall is stone below, brick above: the steel frame goes through
    f.w.box(mesh.detail, "kit_lead", .205, .295, .5, v.top_edges[0]["y_roof"] - .4, 0, .085, "flr")         # its rain pipe from afar, in the place of the plain one
    low.windows[:] = []
    dress_windows(mesh, ctx, b, rear, efforts=(2, 2, 1), far=0, head_kind="segmental", head_mat=lambda s: s.brick(), head_h=.2, head_d=.02, sill_d=.08)
    K.take(mesh, ctx, lambda mat, pts: mat == "east_ac" and -.1 < K.on(f.w, pts)[0] and K.on(f.w, pts)[1] < f.w.L + .1
           and K.on(f.w, pts)[3] < 2.6 and -.05 < K.on(f.w, pts)[4] and K.on(f.w, pts)[5] < 1, "detail")      # the units in front of the basement's grilles
    K.clear_bands(mesh, ctx, rear, -1, .5)
    for line, closed in lines_between(rear, [(f.w, clear[0][0] + .28, clear[0][1] - .28)]):
        K.sweep(mesh.detail, line, [(.05, -.2), (.05, .13), (0, .17)], "blk_granite", ends=False, closed=closed)          # to the foot of the barred windows
    for r in barred:                                      # the meters, between those and the door
        if r.u < door[0].u:
            K.electric_meter(m, f.w, (r.u1 + clear[0][0]) / 2, 1.45, rise=1.0, effort=2)
        else:
            K.gas_meter(m, f.w, (clear[0][1] + r.u0) / 2, 0.0, effort=2)


def beacon_838(mesh, b, ctx, vols):
    """838 Beacon St: a shop of one storey, two display windows either side of a recessed door, a blank
    sign board with two lamps over it."""
    v, m, far = vols[0], mesh.close, mesh.detail
    edges = [e for e in v.top_edges if G.dist(e["a"], e["b"]) > 5]
    street = min(edges, key=lambda e: G.right_normal(e["a"], e["b"])[1])
    yard = max(edges, key=lambda e: G.right_normal(e["a"], e["b"])[1])
    w, rw = _wall(street), _wall(yard)
    # out with the plain shopfront; its sign board, end piers and the entry's walls stay
    y1 = v.top + G.ROOF_UP + .9 - v.parapet
    h = y1 + .2
    y_sign = y1 - h * 12 / 64
    y_bar = y_sign - min(.7, h * .16)
    e0, e1 = v.entry_at[0] * w.L, v.entry_at[1] * w.L

    def old(mat, pts):
        u0, u1, a, c, o0, o1 = K.on(w, pts)
        return -1.3 < o0 and o1 < .3 and c < y_sign + .1 and u0 > -.1 and u1 < w.L + .1 and (o1 > .002 or o0 < -.02 and o1 < -.001)
    K.take(mesh, ctx, old, "detail")
    K.take(mesh, ctx, lambda mat, pts: mat == "blk_bulkhead" and old(mat, pts) and K.on(w, pts)[4] > -.05, "main")
    K.take(mesh, ctx, lambda mat, pts: mat == v.ord.get("fascia") and K.on(w, pts)[1] - K.on(w, pts)[0] < .01 and K.on(w, pts)[4] > -.01
           and K.on(w, pts)[5] < .3, "main")                # the sign board's ends, in one plane with the end piers' own
    K.clear_lit(ctx, w, K.Rect(-.1, w.L + .1, -1, y1), reach=1.4)
    alum, base, bar = "kit_bronze", "blk_granite", .075
    tile = w.L / max(1, round(w.L / 3.2))                   # the painted glass has a bar at the start and in the middle of every tile,
    painted = [tile * (k / 2 + 1.5 / G.TEX_W) for k in range(1, 2 * round(w.L / tile))]       # 3 of its 128 columns wide: ours stand on them
    posts = []
    for u0, u1 in ((.6, e0), (e1, w.L - .6)):
        r = K.Rect(u0, u1, 0, y_sign)
        mid = min(painted, key=lambda u: abs(u - r.u))
        posts += [u0 + bar / 2, mid, u1 - bar / 2]
        at = [(mid - u0) / r.w]
        K.storefront(m, w, r, alum, mullions=at, transom=y_bar, bulkhead=.5, base=base, bar=bar, cap=.05, beads=True, effort=2)
        K.storefront(far, w.out(-.012), r, alum, mullions=at, transom=y_bar, bulkhead=.5, base=base, bar=bar, effort=0)
        w.rect(mesh, base, u0, u1, -.2, .47, .02)
        for a, c in ((u0, mid), (mid, u1)):
            K.glow(ctx, w, K.Rect(a + .04, c - .04, .56, y_sign - .06), o=.026, mat="lit_soft", on=15.6, off=21.6)      # the transom bar stands in front of it
    over = [e0] + [u for u in painted if e0 + .1 < u < e1 - .1] + [e1]       # and over the entry, in the lights above its ceiling
    for u in over[1:-1]:
        w.box(m, alum, u - bar / 2, u + bar / 2, y_bar, y_sign, 0, .08, "flr")
    for t, d in ((m, .082), (far, .07)):
        w.box(t, alum, e0, e1, y_bar - bar / 2, y_bar + bar / 2, 0, d, "fb")
    lights = [K.Rect(a + .04, c - .04, y_bar + .05, y_sign - .06) for a, c in zip(over, over[1:])]
    for q, lamp in kept(w, .026, (0, .02), [K.Rect(lights[0].u0, lights[-1].u1, lights[0].y0, lights[0].y1)], lights) or [(q, "lit_soft") for q in lights]:
        K.glow(ctx, w, q, o=.026, mat=lamp, on=15.6, off=21.6)
    # the entry: glazed cheeks, a door in the back wall
    deep = G.SHOPS_RECESS_D
    back = K.Wall(w.at(e0, -deep), w.at(e1, -deep))
    cheeks = (K.Wall(w.at(e0, 0), w.at(e0, -deep), n=w.eu), K.Wall(w.at(e1, 0), w.at(e1, -deep), n=(-w.eu[0], -w.eu[1])))
    for g in cheeks:
        K.storefront(m, g, K.Rect(0, g.L, .02, y_bar), alum, mullions=0, bulkhead=.48, base=base, proud=.03, effort=1)
        g.rect(mesh, base, 0, g.L, .02, .46, .012)
        K.glow(ctx, g, K.Rect(.08, g.L - .08, .56, y_bar - .08), o=.022, mat="lit_soft", on=15.6, off=21.6)
    K.door(m, back, back.L / 2, .03, .95, 2.13, style="alum", mat=alum, frame_mat=alum, transom=max(.1, y_bar - 2.13 - .03 - .2), side=(back.L - .95 - .24) / 2,
           handle="pull", metal="kit_steel", closed_by=True, kick=True, effort=2, far=far)
    K.glow(ctx, back, K.Rect(.1, back.L - .1, .27, y_bar - .1), o=.028, mat="lit_soft", on=15.6, off=21.6)      # leaf, sidelights and transom in one: the game takes it for a shop's
    door_here(w, w.L / 2, .95, y=.03)
    K.number_plate(m, w, w.L - .3, 1.75, "838", .1)
    _soffit_lamp(mesh, ctx, w, (e0 + e1) / 2, -.5, y_bar)
    # the sign board: a blank panel in its frame, the cornice over it with a sheet-metal cover, two lamps
    g = w.out(.1)
    K.sign_panel(m, g, K.Rect(.35, w.L - .35, y_sign + .12, y1 - .14), v.ord.get("fascia") if v.ord.get("fascia") in G.MAT_INDEX else "kit_sign", alum, .03)
    K.sweep(m, K.Wall(w.at(0, .24), w.at(w.L, .24)), [(0, .0), (.02, .0), (.02, .04), (.05, .07), (.05, .1), (0, .12)], street["trim"], y1 + .02)
    K.sweep(m, K.Wall(w.at(0, .1), w.at(w.L, .1)), K.cavetto(.09, .12, 3), street["trim"], y1 - .15)
    for u in (w.L * .27, w.L * .73):
        K.gooseneck(m, w, u, y1 + .32, reach=.72, drop=.0, effort=2)
        side = [(.102 * math.cos(math.pi * k / 5), .102 * math.sin(math.pi * k / 5)) for k in range(5)]
        from_ = [(-sum(e[n] for e in side) / 2) for n in (0, 1)]
        for j in range(1, 5):                                 # the lens in its mouth: ten sides, laid out in ten rhombs without a lap
            for i in range(j):
                p = [from_[n] + sum(e[n] for e in side[i + 1:j]) for n in (0, 1)]
                shine(ctx, w, [(u + p[0] + s * side[i][0] + t * side[j][0], y1 + .216, .72 + p[1] + s * side[i][1] + t * side[j][1])
                               for s, t in ((0, 0), (1, 0), (1, 1), (0, 1))])
    for s, u in ((-1, .3), (1, w.L - .3)):                    # caps and feet of the end piers
        q = w.returns(u - .3, u + .3, G.BLK_PROUD)
        K.sweep(m, q, K.string_profile(.16, .05, 1), street["trim"], y_sign - .12, ends=False)
        K.sweep(m, q, [(.03, 0), (.03, .42), (0, .47)], base, 0, ends=False)
    # the awning, rolled up under the board, its arms folded against the frame
    a0, a1 = .66, w.L - .66
    K.sweep(m, w.part(a0, a1).out(.1), [(0, 0), (.05, -.03), (.11, 0), (.13, .06), (.09, .12), (0, .14)], "kit_canvas", y_sign - .1)
    w.box(m, "kit_canvas", a0, a1, y_sign - .24, y_sign - .1, .13, .137, "f")
    for u in posts:
        w.box(m, "kit_steel", u - .014, u + .014, y_sign - .55, y_sign - .1, .115, .14, "flrb")
    finish_edges(mesh, b, v)
    # the yard: a steel door with its lamp, a barred window, a louvre, meters, the roof drain
    K.take(mesh, ctx, lambda mat, pts: mat == "blk_granite" and K.on(rw, pts)[3] < .5 and K.on(rw, pts)[4] > -.01 and K.on(rw, pts)[5] < .1)   # the plain base, across the door
    K.clear_box(mesh, ctx, rw, K.Rect(rw.L - 1.1, rw.L, -.1, 1.4), proud=.4)       # the plain meter boxes, where the drain goes
    u = rw.L * .3
    r = way_in(mesh, ctx, rw, u, .06, .14, "wall_brick", dark="kit_grey", far=False, width=.95, style="flush", mat="kit_grey", frame_mat="kit_grey", handle="lever", metal="kit_steel", kick=True, closed_by=True)
    K.head(m, rw, r, "soldier", "wall_brick", .22, effort=2)
    door_step(mesh, rw, r.u0 - .2, r.u1 + .2, .06, .4)
    pack_lamp(mesh, ctx, rw, u, r.y1 + .5)
    q = K.opening(rw.L * .62 - .55, rw.L * .62 + .55, 1.5, 2.6)
    if K.cut(mesh, ctx, rw, [q.opening]):
        in_, _ = K.recess(mesh, rw, q.opening, .12, "wall_brick", "glass_dark")
        K.hung(m, in_, q, "kit_white", (1, 1), effort=2)
        K.glow(ctx, in_, q, o=.007, mat="lit_neutral", on=15.6, off=21.0)
    K.sill(m, rw, q, "trim_stone", .1, .08, effort=2)
    K.head(m, rw, q, "soldier", "wall_brick", .22, effort=2)
    K.window_bars(m, rw, q, effort=2)
    K.louvre(m, rw, K.Rect(rw.L * .8, rw.L * .8 + .6, 2.7, 3.3), pitch=.08, effort=2)
    K.gas_meter(m, rw, rw.L * .82, 0)
    K.electric_meter(m, rw, r.u0 - .5, 1.45, rise=1.5)
    K.conduit(m, rw, [(r.u0 - .5, 2.9), (r.u0 - .5, 3.2), (u, 3.2), (u, r.y1 + .6)], effort=2)            # to the lamp over the door
    drain(m, rw, rw.L - .5, yard["y_roof"], foot=.05, effort=2)
    K.vent_hood(m, rw, rw.L * .46, 3.3)
    for part in _chain(rw, [(r.u0 - .02, r.u1 + .02)]):
        K.sweep(far, part, [(.06, -.2), (.06, .34), (0, .38)], "blk_granite", ends=False)


def _chain(w, gaps):
    return [w.part(a, c) for a, c in w.spans(gaps)]


def _soffit_lamp(mesh, ctx, w, u, o, y):
    """A small round lamp in a soffit, o out from the wall (negative: in a recess)."""
    g = K.Wall(w.at(0, -2.0), w.at(w.L, -2.0))
    K.downlight(mesh.close, g, u, o + 2.0, y - .004, .09, ctx=ctx, effort=1)


# ---- the boathouse ---------------------------------------------------------------------------------------
# Its outline: a body of 30 x 21.5 m with a block of 6 x 12 m at each end. The corners as the map has
# them, x east and y north; W and E the river side's own left and right.
BOAT = {"NW": (-36.69, 373.29), "NE": (-6.43, 371.64), "E1": (-6.66, 366.18), "E2": (-.59, 365.72), "E3": (-1.32, 353.71), "E4": (-7.4, 354.02),
        "SE": (-7.6, 350.09), "SW": (-37.69, 351.85), "W4": (-37.75, 355.8), "W3": (-43.71, 355.91), "W2": (-43.27, 368.25), "W1": (-36.97, 368.02)}


def _boat_rings(v):
    """The corners on the wall line and on the eave line, by name."""
    raw = v.rings[0]
    at = {k: min(range(len(raw)), key=lambda i: G.dist(raw[i], p)) for k, p in BOAT.items()}
    o = G.offset_ring(raw, G.wall_out(v.top))
    f = G.offset_ring(raw, G.wall_out(v.top) + BOAT_OVER)
    return {k: o[i] for k, i in at.items()}, {k: f[i] for k, i in at.items()}, o, f


def _boat_pitch(f):
    """Metres of rise a metre: from the eaves to a ridge at BOAT_RIDGE over the middle of the body."""
    return (BOAT_RIDGE - BOAT_EAVE) / (.5 * G.dist(f["NW"], f["SW"]))


def boathouse_roof(mesh, v, ring_o, y_eave):
    """The hipped copper roof: one over the body, a lower one over each end block dying into it, a white
    eave all round and a half-round gable on each of the four sides."""
    o, f, ring, eave = _boat_rings(v)
    k, mat = _boat_pitch(f), v.roof_mat

    def plane(p, q):                                  # the slope rising inwards from the eave p -> q (outside on the right)
        n = G.right_normal(p, q)
        return -k * n[0], -k * n[1], y_eave + k * (n[0] * p[0] + n[1] * p[1])

    def slopes(poly, planes, over=()):
        for i, (gx, gy, c) in enumerate(planes):
            part = list(poly)
            for j, (hx, hy, d) in enumerate(planes):
                if i != j and len(part) > 2:
                    part = G.clip_halfplane(part, gx - hx, gy - hy, c - d)
            for hx, hy, d in over:                    # only where it stands above these
                if len(part) > 2:
                    part = G.clip_halfplane(part, hx - gx, hy - gy, d - c)
            if len(part) > 2 and abs(G.signed_area(part)) > .05:
                mesh.sloped(mat, part, lambda q, gx=gx, gy=gy, c=c: gx * q[0] + gy * q[1] + c)
    body = [f["SW"], f["SE"], f["NE"], f["NW"]]
    sides = [plane(p, q) for p, q in zip(body, body[1:] + body[:1])]
    slopes(body, sides)
    for a, b_, c, d, own in (("E4", "E3", "E2", "E1", 1), ("W1", "W2", "W3", "W4", 3)):
        P = [f[x] for x in (a, b_, c, d)]
        run = 8.0 / G.dist(P[0], P[1])
        into = [(q[0] + (q[0] - e[0]) * run, q[1] + (q[1] - e[1]) * run) for q, e in ((P[0], P[1]), (P[3], P[2]))]
        slopes([into[0], P[1], P[2], into[1]], [plane(P[0], P[1]), plane(P[1], P[2]), plane(P[2], P[3])], [sides[own]])
    n = len(ring)
    for i in range(n):
        j = (i + 1) % n
        w = K.Wall(eave[i], eave[j])
        mesh.wall("trim_white", eave[i], eave[j], y_eave - .24, y_eave + .01)
        mesh.face("trim_white", [(ring[i][0], y_eave - .24, -ring[i][1]), (ring[j][0], y_eave - .24, -ring[j][1]),
                                 (eave[j][0], y_eave - .24, -eave[j][1]), (eave[i][0], y_eave - .24, -eave[i][1])])
    for w, u, r in boat_gables(v):
        lunette(mesh, w, u, r, y_eave, k, mat)
    return BOAT_RIDGE


def boat_gables(v):
    """(Wall, place along it, radius) of the four half-round gables: they are published, their size and
    exact place are not (ESTIMATE)."""
    o = _boat_rings(v)[0]
    out = []
    for a, c, r in (("NE", "NW", 3.0), ("SW", "SE", 3.0), ("E3", "E2", 2.2), ("W2", "W3", 2.2)):
        w = K.Wall(o[a], o[c])
        out.append((w, w.L / 2, r))
    return out


def _arc(u, y, r, n):
    return [(u + r * math.cos(math.pi * i / n), y + r * math.sin(math.pi * i / n)) for i in range(n + 1)]


LUNETTE_FOOT = .22                                    # m above the eave where the half circle springs


def lunette(mesh, w, u, r, y_eave, k, mat, n=10):
    """A half-round wall rising out of the eaves, with a barrel roof running back into the slope."""
    y0, over = y_eave + LUNETTE_FOOT, .28
    shingle = shingles()
    t = K.Wall(w.a, w.b, tops=True)
    foot = [(u + r, y_eave - .02), (u - r, y_eave - .02)]
    t.shape(mesh, shingle, _arc(u, y0, r, n) + foot[::-1], .02)
    rim = _arc(u, y0, r + .16, n)
    deep = lambda y: min(over - .02, BOAT_OVER - (y - y_eave) / k - .12)
    for p, q in zip(rim, rim[1:]):
        t.face(mesh, mat, [(p[0], p[1], over), (p[0], p[1], deep(p[1])), (q[0], q[1], deep(q[1])), (q[0], q[1], over)])
    K.trim(mesh, t, _arc(u, y0, r - .2, n), [(0, .02), (0, over), (.36, over)], "trim_white", ends=False)


def shingles():
    """The boathouse's wall: yellow shingles, as published. The surface shader draws the kind a name begins
    with: clapboard gives the courses and their butts, COURSE apart, shingle_gaps() what stands between two
    shingles of a course."""
    return G.plain_material("clapboard_%02x%02x%02x" % SHINGLES, SHINGLES)


COURSE = .115                                         # m: `clapboard` in src/building-surface.js; its courses begin at height 0


def shingle_gaps(m, b, f, gaps, low=.4, full=2.3, high=BOAT_EAVE - .55):
    """The upright gaps between the shingles of a wall, one dark sliver each: shingles are of any width from
    a hand to two, and no gap stands over another, it moves a finger on. All of them up to the height
    `full`; above that single slivers, wider and by degrees fewer up to the frieze, because a gap of 5 mm is
    gone from sight 5 m off. gaps: [(Wall, u0, u1)] to leave out (doorways)."""
    w, r = f.w, K.rng(b, f"shingles{f.w.a[0]:.1f},{f.w.a[1]:.1f}")
    shut = [(q.u0 - .13, q.u1 + .13, q.y0 - .1, q.y1 + .16) for s in f.storeys for q in (t.opening for t in s.windows)]
    shut += [(u0, u1, 0, 2.95) for g, u0, u1 in gaps if g is w]
    last = []
    for k in range(math.ceil(low / COURSE), int(high / COURSE)):
        y0, y1, here, u = k * COURSE + .004, (k + 1) * COURSE - .005, [], .17 + .15 * r.random()
        share, near = 1 - .5 * max(0.0, y1 - full) / (high - full), y1 < full
        while u < w.L - .18:
            u = next((t + .027 for t in last if abs(u - t) < .025), u)
            here.append(u)
            if r.random() < share and not any(a < u < c and z0 < y1 and y0 < z1 for a, c, z0, z1 in shut):
                foot = [(u - .0024, y0), (u + .0026, y0)] if near else [(u - .004, y0), (u + .004, y0)]
                top = [(u + .0023, y1), (u - .0019, y1)] if near else [(u, y1)]
                w.face(m, "generic_roofs_gap", [(x, y, SKIN + .004) for x, y in foot + top])
            u += .1 + .15 * r.random()
        last = here


def boathouse(mesh, b, ctx, vols):
    """DeWolfe Boathouse: yellow shingles, white trim, red doors."""
    v, m, far = vols[0], mesh.close, mesh.detail
    faces = K.street_faces(K.painted(mesh, ctx), ctx, b, 1.2)
    K.clear_windows(mesh, ctx, faces)
    old_door_out(mesh, ctx, v, faces, wide=2.2)
    K.clear_bands(mesh, ctx, faces, -1, 9.0)
    yellow, white = shingles(), "kit_white"
    o, eave, ring, line = _boat_rings(v)
    ys = faces[0].ys
    side = lambda a, c: next(f for f in faces if math.dist(f.w.a, o[a]) < .1 and math.dist(f.w.b, o[c]) < .1)
    north, south, east = side("NE", "NW"), side("SW", "SE"), side("E3", "E2")

    def gone(f, u0, u1, k=0):                         # windows that make way: the shingles close over them
        s = f.storeys[k]
        for r in s.windows[:]:
            if r.u1 + r.fx > u0 and r.u0 - r.fx < u1:
                s.windows.remove(r)
                K.clear_lit(ctx, f.w, r.grow(.2))
    main_u = 15.7                                     # the middle footway ends here
    gone(north, main_u - 1.9, main_u + 1.9)
    gone(north, 5.7 - .9, 5.7 + .9)
    gone(east, 2.6 - .9, 2.6 + .9)
    gone(south, 0, south.w.L)
    terrace = (7.0, 22.8)                             # where the map has the roof over the boat bays
    upper = [r.u for r in south.storeys[1].windows]
    out_at = (upper[3], upper[-4])                    # two of the upper windows are doors to the balcony
    for u in out_at:
        gone(south, u - .3, u + .3, 1)
    for f in faces:
        K.skin(mesh, f, yellow, SKIN)
    lamps = []
    # the entrance on the plaza side: a glazed red pair between sidelights under a flat canopy
    w = north.w
    r = way_in(mesh, ctx, w, main_u, .06, .3, white, "blk_granite", front=SKIN, width=.95, leaves=2, style="glazed", mat=RED, frame_mat=white, transom=.42, side=.55, handle="pull", metal="kit_steel", closed_by=True, kick=True, hall=22.0)
    K.door_case(m, w, r, "plain", white, width=.16, d=.05, effort=2, far=far)
    t = K.Wall(w.a, w.b, tops=True)
    K.canopy(mesh, t, r.u0 - .3, r.u1 + .3, 2.98, 1.15, .16, "trim_white", edge="kit_white", lamps=3, ctx=ctx, small=m, rods=2, rise=.7, rod_mat="kit_steel", effort=2)
    door_step(mesh, w, r.u0 - .25, r.u1 + .25, .06, .5)
    gaps = [(w, r.u0 - .17, r.u1 + .17)]
    lamps += [(w, r.u0 - .5, 2.2), (w, r.u1 + .5, 2.2)]
    K.sign_panel(m, w, K.Rect(r.u1 + .75, r.u1 + 1.35, 1.3, 1.7), "kit_bronze", "kit_brass", .03)
    # plain doors where the other footways end
    for f, u in ((north, 5.7), (east, 2.6)):
        q = way_in(mesh, ctx, f.w, u, .06, .12, white, "blk_granite", front=SKIN, width=.91, style="half", mat=RED, frame_mat=white, handle="lever", metal="kit_steel", kick=True, closed_by=True)
        K.door_case(m, f.w, q, "plain", white, width=.12, d=.045, effort=2, far=far)
        door_step(mesh, f.w, q.u0 - .2, q.u1 + .2, .06, .4)
        gaps.append((f.w, q.u0 - .13, q.u1 + .13))
        lamps.append((f.w, u, q.y1 + .5))
    # the river front: four working boat doors (published; another page says six), a fixed glazed bay at each end
    w, sill_y = south.w, .02
    wide, pier, high = 4.6, .62, 3.12
    x, piers = w.L / 2 - 2 * wide - 1.5 * pier, []
    for i in range(4):
        q = K.Rect(x, x + wide, sill_y, high)
        K.cut(mesh, ctx, w, [q])
        back, _ = K.recess(mesh, w.out(SKIN), q, .16 + SKIN, RED, back="kit_white", floor="blk_granite")
        K.overhead_door(m, back, q, "sectional", white, RED, panels=6, lites=5, lite_row=4, hood=0, handle=True, key=False, effort=1)
        back.rect(far, "glass_dark", q.u0 + .3, q.u1 - .3, 2.12, 2.5, .003)
        K.door_case(m, w, q, "plain", RED, width=.14, d=.06, effort=1, far=far)
        gaps.append((w, q.u0 - .15, q.u1 + .15))
        piers.append(q.u0 - pier / 2)
        x += wide + pier
    piers.append(x - pier / 2)
    lamps += [(w, u, 2.2) for u in piers[1:-1]]
    for u in (2.35, w.L - 2.35):
        q = K.opening(u - 1.5, u + 1.5, .7, 3.0)
        w.rect(mesh, "glass_dark", q.u0, q.u1, q.y0, q.y1, .02)
        K.casing(m, w, q, white, .1, .06, "rtl", 1)
        K.fixed(m, w, q, white, us=[1 / 3, 2 / 3], ys=[.74], bar=.05, proud=.06, effort=1)
        K.sill(m, w, q, white, .06, .09, effort=1)
        K.frame(far, w, white, q.grow(.12), q, .03, returns="")
        for j in range(3):
            K.glow(ctx, w, K.Rect(q.u0 + q.w * j / 3 + .04, q.u0 + q.w * (j + 1) / 3 - .04, q.y0 + .04, q.y1 - .04), o=.026, mat="lit_soft", on=17.0, off=20.5)
    # the balcony over them at the second floor
    y2, (t0, t1), deep = ys[1] + .02, terrace, 1.75
    st = K.Wall(w.a, w.b, tops=True)
    st.box(mesh, "trim_white", t0, t1, y2 - .3, y2, 0, deep, "flrtb")
    for u in piers[1:-1]:                                # on the piers, over the lamps: the doors stay clear
        w.bracket(mesh, "trim_white", [(0, y2 - 1.05), (.1, y2 - 1.05), (deep - .35, y2 - .42), (deep - .35, y2 - .3)], u - .07, u + .07)
    path = [(t0 + .05, y2, 0), (t0 + .05, y2, deep - .06), (t1 - .05, y2, deep - .06), (t1 - .05, y2, 0)]
    K.guard(m, w, path, "picket", 1.07, white, every=1.95, bar=.05, pitch=.125, effort=1)
    K.guard(far, w, path, "bars", 1.05, white, every=3.9, bar=.05, cables=3, two_sided=False, effort=0)
    for u in out_at:
        q = K.door(m, w.out(.012), u, y2, .8, 2.1, 2, "french", RED, white, handle="knob", metal="kit_steel", effort=1, far=far)
        K.door_case(m, w, q, "plain", white, width=.1, d=.045, effort=1)
    for w_, u, y in lamps:
        lit_lantern(mesh, ctx, w_.out(SKIN), u, y, mat="kit_black", o=.18, far=w_ is north.w)
    # windows: painted wood, no stone
    dress_windows(mesh, ctx, b, faces, efforts=(2, 1), far=1, sill_mat=white, head_mat=white, head_h=.13, head_d=.065, sill_h=.06, sill_d=.09, airy=.08)
    for f in faces:
        if f.w.n[1] > -.5:                            # not on the river side: the water comes up to that wall
            shingle_gaps(m, b, f, gaps)
    # foot, corners, eaves
    for pts, closed in lines_between(faces, gaps):
        K.sweep(far, pts, [(.03, -.2), (.03, .2)], "blk_granite", ends=False, closed=closed)
        K.sweep(m, pts, [(.03, .2), (.05, .2), (.05, .36), (.012, .39)], white, ends=False, closed=closed)
    names = list(BOAT)
    y1 = BOAT_EAVE - .24
    for i, c in enumerate(names):
        p, q, s = o[c], o[names[i - 1]], o[names[(i + 1) % len(names)]]
        if (p[0] - q[0]) * (s[1] - p[1]) - (p[1] - q[1]) * (s[0] - p[0]) < 0:      # the names run clockwise: a corner that stands out
            K.corner_board(m, (s, p, q), .39, y1 - .26, .16, .035, white, effort=1)
            K.corner_board(far, (s, p, q), .2, y1 - .26, .15, .02, white, effort=0)
    K.sweep(far, ring, [(.03, -.26), (.03, 0)], white, y1, ends=False, closed=True)
    K.sweep(m, ring, [(.03, -.27), (.055, -.27), (.055, -.23), (.03, -.21)], white, y1, ends=False, closed=True)
    seam = ((line[0][0] + line[-1][0]) / 2, (line[0][1] + line[-1][1]) / 2)        # it meets itself on a straight eave, not at a corner
    K.gutter(m, [seam] + list(line) + [seam], BOAT_EAVE + .02, white, .13, ends=False, effort=1)
    for a, c, u in (("NE", "NW", .45), ("NE", "NW", -.45), ("SW", "SE", .45), ("SW", "SE", -.45), ("E3", "E2", .45), ("W2", "W3", .45)):
        g = K.Wall(o[a], o[c])
        K.downspout(m, g, u if u > 0 else g.L + u, y1 + .02, foot=.06, over=[(.18, .4, .05), (y1 - .3, y1, .06)], mat=white, effort=1)
    boat_top(mesh, ctx, v, eave)
    # what a wall like this carries: a sprinkler connection with its bell, an intercom, a camera, taps, a meter, a louvre
    ps, g = wide_piers(north.storeys[0], .5), north.w.out(SKIN)
    a, c = ps[2]
    K.sprinkler_connection(m, g, (a + c) / 2, .85)
    K.alarm_bell(m, g, (a + c) / 2, 2.75)
    K.intercom(m, g, r.u1 + .42, 1.4, buttons=(1, 3))
    a, c = ps[4]
    K.camera(m, g, (a + c) / 2, 3.55, to=-1)
    a, c = wide_piers(east.storeys[0], .4)[-1]
    K.electric_meter(m, east.w, (a + c) / 2, 1.45, rise=1.4)
    K.hose_bib(m, east.w, a + .15, .7)
    a, c = wide_piers(north.storeys[0], .5)[-2]
    K.hose_bib(m, north.w, (a + c) / 2, .7)
    a, c = wide_piers(north.storeys[0], .5)[1]
    K.louvre(m, north.w, K.Rect((a + c) / 2 - .25, (a + c) / 2 + .25, 2.45, 2.9), mat=white, pitch=.07, depth=.03)
    for u in (3.9, w.L - 3.9):
        K.hose_bib(m, w, u + (.25 if u < 9 else -.25), .6)


def boat_top(mesh, ctx, v, f):
    """The gables' mouldings and half-round lights, the caps on ridges and hips."""
    m, far, white = mesh.close, mesh.detail, "kit_white"
    y0 = BOAT_EAVE + LUNETTE_FOOT
    for w, u, r in boat_gables(v):
        q = .62 * r
        g = w.out(.02)
        K.fanlight(m, g, u - q, u + q, y0 + .22, "round", white, rays=7 if r > 2.5 else 5, bar=.08, effort=1)
        K.fanlight(far, g.out(-.012), u - q + .01, u + q - .01, y0 + .22, "round", white, rays=0, bar=.09, effort=0)
        K.trim(m, w, _arc(u, y0 + .22, q, 12), [(0, .03), (0, .1), (.1, .1), (.13, .07), (.13, .02)], white, ends=False)
        K.sill(m, g, K.Rect(u - q - .06, u + q + .06, y0 + .22, y0 + 1), white, .08, .1, effort=1)
        K.trim(m, w, _arc(u, y0, r - .27, 14), [(0, .02), (0, .05), (.035, .07), (.07, .05), (.07, .02)], RED, ends=False)
        K.trim(m, w, _arc(u, y0, r - .2, 14), [(.03, .282), (.03, .3), (.1, .31), (.1, .284), (.24, .284), (.24, .32), (.34, .33), (.34, .28)], white, ends=False)
        top = [(uu, y) for uu, y in _arc(u, y0 + .22, q - .08, 24)]
        for i in range(6):                               # the light behind it, in upright strips
            a, c = u - q * .8 + q * 1.6 * i / 6, u - q * .8 + q * 1.6 * (i + 1) / 6
            h = min(math.sqrt(max(0, (q - .1) ** 2 - (x - u) ** 2)) for x in (a, c))
            K.glow(ctx, g, K.Rect(a, c, y0 + .3, y0 + .22 + h), o=.028, mat="lit_soft", on=17.0, off=21.5)
    k = _boat_pitch(f)
    half = .5 * G.dist(f["NW"], f["SW"])
    mid = lambda p, q: ((p[0] + q[0]) / 2, (p[1] + q[1]) / 2)
    e, w_ = mid(f["NE"], f["SE"]), mid(f["NW"], f["SW"])
    L = G.dist(e, w_)
    t = lambda p, q, d: (p[0] + (q[0] - p[0]) * d / G.dist(p, q), p[1] + (q[1] - p[1]) * d / G.dist(p, q))
    r1, r2 = t(e, w_, half), t(w_, e, half)
    P = lambda p, y: (p[0], p[1], y + .01)
    K.ridge_cap(m, P(r2, BOAT_RIDGE), P(r1, BOAT_RIDGE), "roof_copper", .16, (k, k), effort=1)
    for c, r in (("NE", r1), ("SE", r1), ("NW", r2), ("SW", r2)):
        K.ridge_cap(m, P(f[c], BOAT_EAVE), P(r, BOAT_RIDGE), "roof_copper", .14, (k * .7, k * .7), effort=1)
    for a, c in (("E2", "E3"), ("W2", "W3")):
        inner = {"E2": "E1", "W2": "W1"}[a]
        h = .5 * G.dist(f[a], f[c])
        s = t(mid(f[a], f[c]), mid(f[inner], f[{"E3": "E4", "W3": "W4"}[c]]), h)
        for x in (a, c):
            K.ridge_cap(m, P(f[x], BOAT_EAVE), P(s, BOAT_EAVE + k * h), "roof_copper", .14, (k * .7, k * .7), effort=1)
