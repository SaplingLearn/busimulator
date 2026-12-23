"""Apartment houses and shops: the brick block with shops at Kenmore (650 to 660 Beacon Street), the two
low shops at 627 Commonwealth Avenue, the four mansard houses 708 to 714 and the dormitory 722 to 726.

The generator (make_building_models.py) builds the massing and the painted walls; what a walker sees
within a few metres is put on here. Three volumes need more than dressing, so their shapes are here too:
the bows of the Beacon Street block (bow_stack), and the terrace houses, whole (terrace_house).

What is known (READ) and what is only usual for the type (ESTIMATE):
  Beacon Street   offices over shops and restaurants, brick (city design papers 2021; BU Today 2019).
                  Nothing here says who lives or trades in it: blank signs, no nameplates, and none of the
                  fire escapes or balconies that would make it flats. The fronts' stonework is ESTIMATE.
  708 to 714      row houses of 1875, "Second Empire and Panel Brick" (BU Housing's residence pages, for
                  710 and 714), two storeys and a roof storey (OSM): so brick, slate mansards with
                  dormers, brick panels. Which house had which door or hood is not known: seeded.
  722 to 726      five storeys, two street numbers, a court between its wings (OSM). A door in each wing,
                  in the flat wall by the court, is ESTIMATE; so is everything else on it.
"""
import math

from . import kit as K

G = None

PLAIN = {"apt_slate_band": (88, 80, 86), "apt_path": (176, 170, 158), "apt_path_edge": (150, 92, 72)}

BEACON = {  # sash: paint; heads: of the windows of the 2nd, 3rd and 4th floor; lamps: gooseneck lamps over the shops; doors: the bays with a
            # shop door, at the places the insides use; metal: storefronts; panels: under the bows' windows
    "way/29559484": dict(heads=("key", "splayed", "flat"), lamps=(0, 2, 5, 7), doors=(2, 6), metal="kit_black", panels="trim_stone"),
    "way/485216309": dict(heads=("splayed", "flat", "flat"), lamps=(), doors=(), metal="kit_bronze", panels="brick"),
    "way/485216311": dict(heads=("cap", "flat", "flat"), lamps=(), doors=(), metal="kit_green", panels="trim_stone"),
    "way/485216313": dict(heads=("splayed", "splayed", "flat"), lamps=(), doors=(), metal="kit_bronze", panels="brick"),
    "way/485216314": dict(heads=("flat", "key", "flat"), lamps=(0, 2, 4, 6), doors=(1, 5), metal="kit_black", panels="trim_stone"),
}
SHOPS = {  # which of the two has which colour is not known: they are only told apart
    "relation/9686032": dict(fascia="ord_fascia_red", awning=False, metal="kit_black"),
    "relation/9686033": dict(fascia="ord_fascia_char", awning=True, metal="kit_bronze"),
}
TERRACE = {  # corner: the ring's corner where the front starts, at its east end; over: how far the front runs past the party lines at its two
            # ends (4 cm meets the next house; the tall neighbours of the row's ends stand 0.25 and 0.3 m over the line, and it stops at their
            # walls); the rest is seeded variety, not known house by house
    "way/1189253162": dict(corner=2, door="kit_green", hood="hood", dormer="pediment", band=False, leaf="panel4", over=(.04, -.25)),         # 714
    "way/1189253163": dict(corner=2, door="kit_black", hood="pediment", dormer="round", band=True, leaf="panel6"),         # 712
    "way/1189253164": dict(corner=4, door="kit_oak", hood="hood", dormer="pediment", band=True, leaf="half"),              # 710
    "way/1189253165": dict(corner=2, door="kit_door_red", hood="pilasters", dormer="round", band=False, leaf="panel4", over=(-.3, .04)),    # 708
}
COURT = "way/1189253160"
BUILDINGS = {*BEACON, *SHOPS, *TERRACE, COURT}


def finish(mesh, b, ctx, vols, top):
    v = vols[0]
    if b.ref in BEACON:
        beacon(mesh, b, ctx, v)
    elif b.ref in SHOPS:
        shop(mesh, b, ctx, v)
    elif b.ref in TERRACE:
        terrace(mesh, b, ctx, v)
    elif b.ref == COURT:
        dorm(mesh, b, ctx, v)


# ---- shared -------------------------------------------------------------------------------------

def both(f, m, far, w, *a, e=2, **k):
    """The part f on the close tier, and its plain copy, 1.5 cm less proud, on the detail tier."""
    f(m, w, *a, effort=e, **k)
    f(far, w.out(-.015), *a, effort=0, **k)


def swept(m, far, line, profile, plain, mat, y, out=0.0, ends=False, closed=False):
    """A moulding on the close tier with `plain`, a few facets of it, on the detail tier just behind."""
    K.sweep(m, line, profile, mat, y, out=out, ends=ends, closed=closed)
    K.sweep(far, line, plain, mat, y, out=out - .012, ends=False, closed=closed)


def tiles(ctx, w, r, o, on=15.4, off=24.0, mat="lit_soft"):
    """The evening light behind the glass r of a door: in panes under 0.57 m, which the lights take for lamps, and leave in front of the glass."""
    n, k = max(1, math.ceil(r.w / .54)), max(1, math.ceil(r.h / .54))
    for i in range(n):
        for j in range(k):
            K.glow(ctx, w, K.Rect(r.u0 + r.w * i / n, r.u0 + r.w * (i + 1) / n, r.y0 + r.h * j / k, r.y0 + r.h * (j + 1) / k), o=o, on=on, off=off, mat=mat)


def see_in(mesh, ctx, w, r, metal=None, posts=(), rails=(), light=None, lobby=False):
    """Takes the dark sheets out of a glazed door the kit stood on w, inside the Rect r, so that the wall's own glass shows behind its
    leaves, with the room in it. light: (on, off), the evening light of that room, where no shop window behind gives it already.
    lobby: that light runs on 0.32 m behind the jambs on both sides, where nobody sees it: at 2.24 m the game takes it for a glazed front,
    which it always lights, and not for one window among many, of which it leaves half dark.
    metal, posts, rails: a few plain bars on the detail tier, all that is left of the door beyond the close tier's reach."""
    def pane(mat, pts):
        if mat != "glass_dark":
            return False
        u0, u1, y0, y1, o0, o1 = K.on(w, pts)
        return r.u0 - .1 < u0 and u1 < r.u1 + .1 and r.y0 - .1 < y0 and y1 < r.y1 + .1 and .0 < o0 and o1 < .12
    K.take(mesh, ctx, pane, "close")
    if metal:
        for u, h in posts:
            w.box(mesh.detail, metal, u - h, u + h, r.y0, r.y1, 0, .02, "f")
        for y in rails:
            w.box(mesh.detail, metal, r.u0, r.u1, y - .04, y + .04, 0, .02, "f")
    if light:
        e = .32 if lobby else 0
        G._lit_quad(ctx, w.a, w.b, w.n, .01, (r.u0 - e) / w.L, (r.u1 + e) / w.L, r.y0, r.y1, "lit_soft", [light])


def room(mesh, mat, w, u0, u1, y0, y1, shop=False):
    """What closes a recess behind a glazed door: the wall's own painted glass, so that a room is seen in it by day as in the shop windows
    beside it. Two floor-high lobby panes with their post in the middle and their bar behind the door's own transom (2.13 m up), or one shop
    pane, drawn over the whole width."""
    (a, c), (lo, hi) = ((67.5, 127.5), (.112, .795)) if shop else ((1.5, 86.5), (.018, .018 + .2275 * (y1 - y0)))
    vb, vt = G.band_v(G.B_SHOP if shop else G.B_LOBBY)
    cell = 0 if shop else 4                                  # which bay of the painted front it is: some way along the hall
    mesh.wall(mat, w.at(u0), w.at(u1), y0, y1, (cell + a / G.TEX_W, cell + c / G.TEX_W, vb + (vt - vb) * lo, vb + (vt - vb) * hi))


def lamp(m, ctx, w, u, y, mat="kit_black", h=.42, o=.2, square=False):
    """A wall lantern whose panes glow at night, each of those one sees, so that the light stays on the glass from the side as well."""
    K.lantern(m, w, u, y, mat, h=h, o=o, square=square)
    a = h * .2 * .88 if square else h * .22
    ring = [(-a, -a), (-a, a), (a, a), (a, -a)] if square else [(a * math.sin(math.pi * k / 3), a * math.cos(math.pi * k / 3)) for k in (-2, -1, 0, 1, 2)]
    for p, q in zip(ring, ring[1:]):
        f = K.Wall(w.at(u + p[0], o + p[1]), w.at(u + q[0], o + q[1]))
        K.glow(ctx, f, K.Rect(f.L * .13, f.L * .87, y - h * .25, y + h * .25), o=.004)


def sign_lamp(m, w, u, y, reach, drop, mat, shade, effort=None):
    """A gooseneck lamp over a sign, with the turned-in rim of its shade round the glass."""
    K.gooseneck(m, w, u, y, reach=reach, drop=drop, mat=mat, shade=shade, effort=effort)
    y, n = y - drop - .104, 10
    ring = [[(u + r * math.sin(2 * math.pi * k / n), y, reach + r * math.cos(2 * math.pi * k / n)) for k in range(n + 1)] for r in (shade + .004, shade * .7)]
    for k in range(n):
        w.face(m, mat, [ring[0][k + 1], ring[0][k], ring[1][k], ring[1][k + 1]])


# ---- the Beacon Street block ----------------------------------------------------------------------

BOW_D, BOW_S = .75, .62       # m: how far a bow stands out, and how much of its width a slanting side takes


def bow_stack(mesh, ctx, v, e, u, bay, ys, mat):
    """A bow of three facets from the 2nd floor to the eaves, centred u along the front e: the same brick
    and windows as the wall round it (B_HOTEL), a pair of them in front and one in each side."""
    w, band = K.Wall(e["a"], e["b"]), G.B_HOTEL
    half = min(bay * .54, 1.75, u - .1, w.L - u - .1)
    pts = [w.at(u - half), w.at(u - half + BOW_S, BOW_D), w.at(u + half - BOW_S, BOW_D), w.at(u + half)]
    vb, vt = G.band_v(band)
    b0, b1 = G.blank_u(band)
    rects = G.lit_rects(band)
    r = K.rng(v.key, f"bow{u:.1f}")
    facets = K.bow(pts)
    for k in range(1, len(ys) - 1):
        y0, y1 = ys[k], ys[k + 1]
        plan = G._floor_plan(ctx, v, k)
        for i, f in enumerate(facets):
            if i == 1:
                px, lit = [(12.0, 116.0, 0.0, f.L)], rects
            else:                                             # one window in the middle: the paint of a pair, cut off before the second, and plain wall
                s, lit = .0168, rects[:1]
                x0 = 41 - f.L / s / 2
                px = [(x0, 64.4, 0.0, (64.4 - x0) * s)]
                mesh.wall(mat, f.at((64.4 - x0) * s), f.b, y0, y1, (b0, b0 + (b1 - b0) * .3, vb, vt))
            x0, x1, a, b = px[0]
            mesh.wall(mat, f.at(a), f.at(b), y0, y1, (x0 / G.TEX_W, x1 / G.TEX_W, vb, vt))
            for g0, r0, g1, r1 in lit if ctx.lit is not None and plan and plan[0] else ():
                if r.random() < .1:
                    continue
                G._lit_quad(ctx, f.at(a), f.at(b), f.n, G.LIT_OUT, (g0 - x0) / (x1 - x0), (g1 - x0) / (x1 - x0), y1 - (y1 - y0) * r1 / G.BAND_H,
                            y1 - (y1 - y0) * r0 / G.BAND_H, "lit_cool", [(plan[1] + r.random() * .3, plan[2] + r.random() * .25)])
    ring = G.oriented(list(pts), True)
    for f in facets:
        mesh.wall("trim_stone", f.a, f.b, ys[-1], ys[-1] + .3)
    mesh.flat("trim_stone", [ring], ys[-1] + .3, True)
    mesh.flat("trim_stone", [ring], ys[1], False)
    return {"pts": pts, "u0": u - half, "u1": u + half, "facets": facets}


def beacon(mesh, b, ctx, v):
    m, far, look = mesh.close, mesh.detail, BEACON[b.ref]
    faces = K.painted(mesh, ctx)
    front = next(f for f in faces if f.storeys[0].band == G.B_SHOP)
    K.take(mesh, ctx, lambda mat, pts: mat in ("trim_metal", "east_ac"), "detail")       # the generic pipes and meters: alley() has its own
    w, bows, ys, roof = front.w, sorted(v.ord["bows"], key=lambda q: q["u0"]), front.ys, K.roofline(v)
    facets = [f for f in faces if f.y0 > 1 and any(math.dist(g.a, f.w.a) < .05 or math.dist(g.b, f.w.b) < .05 for q in bows for g in q["facets"])]
    alleys = [f for f in faces if f is not front and f not in facets and f.ahead > 1.4]

    nb = max(1, round(w.L / 3.4))
    p, ent = w.L / nb, nb // 2                            # a shop bay; the bay of the lobby door
    runs = [(0, ent), (ent + 1, nb)]
    K.clear_lit(ctx, w, K.Rect(0, w.L, -.2, ys[1] - .1))     # the shops keep shop hours and a shop's warm light, whatever is upstairs
    for i in range(nb):
        for x0, y0, x1, y1 in G.SHOPS_SHOP_LITES if i != ent else ():
            h = ys[1] - ys[0]
            G._lit_quad(ctx, w.a, w.b, w.n, G.SHOPS_LIT_OUT, (i + x0 / G.TEX_W) / nb, (i + x1 / G.TEX_W) / nb, ys[1] - h * y1 / G.BAND_H, ys[1] - h * y0 / G.BAND_H, "lit_soft", [(15.2, 22.5)])
    entrance(mesh, b, ctx, v, w, (ent + .5) * p, p, ys, front.storeys[0].mat)
    for i0, i1 in runs:
        if i1 > i0:
            shopfront(mesh, b, ctx, v, w, i0, i1, p, i0 == 0, i1 == nb, look)

    # the band course over the shops: a moulded nose on the plain box, joints, and lamps on some of it
    y = ys[1]
    swept(m, far, w, K.stack(K.step(.02), K.step(0, .05), K.ogee(.07, .05), K.step(.015), K.step(0, .05), K.step(-.085)), [(.0, .02), (.085, .1), (.085, .17), (0, .17)],
          "trim_stone", y - .17, out=.3)
    K.sweep(m, w, K.cavetto(.09, .08), "trim_stone", y - .49, out=.12, ends=False)
    K.joints(m, w.out(.3), [w.L * k / nb for k in range(1, nb)], y0=y - .4, y1=y - .17, mat="kit_mortar", width=.01, o=.003)
    for i in look["lamps"]:
        u = (i + .5) * p
        sign_lamp(m, w.out(.3), u, y - .28, .42, .12, look["metal"], .15, effort=2)
        K.glow(ctx, w.out(.3), K.Rect(u - .12, u + .12, y - .5, y - .44), o=.42, on=15.6, off=24.5)

    # the windows of the flat wall and of the bows
    for f in [front] + facets:
        for s in f.storeys[1:] if f is front else f.storeys:
            k = min(range(len(ys)), key=lambda i: abs(ys[i] - s.y0))
            e = (2, 2, 2, 1, 1)[k - 1]
            kind = look["heads"][k - 1] if k <= 3 else "flat"
            if f is not front and kind == "cap":
                kind = "flat"
            course = k in (1, 5)                             # a sill course runs under these two floors
            for r in s.windows:
                window(m, far, f, s, r, kind, course, e)

    # sill courses and the bows' own mouldings, carried round every bow
    line = [w.a] + [q for t in bows for q in t["pts"]] + [w.b]
    for k in (1, 5):
        s = front.storeys[k]
        r = (s.windows or s.hidden)[0]
        yy = r.opening.y0 - .16
        swept(m, far, line, K.stack(K.step(.03), K.step(0, .03), K.ovolo(.035, .035), K.step(.02), K.step(0, .075), K.step(-.085, .02)), [(0, 0), (.085, .06), (.085, .14), (0, .16)],
              "trim_stone", yy)
    for t in bows:
        bow_dress(m, far, w, t, front, ys, look)

    # entablature: architrave, bed moulding, blocks and crown on the cornice box the generator built; cresting on some
    c, eave, soffit, crown = v.ord["cornice"], roof["eave"], roof["soffit"], roof["top"]
    swept(m, far, line, K.stack(K.step(.05), K.step(0, .07), K.step(.02), K.step(0, .07), K.step(.03), K.step(0, .02), K.step(-.1)), [(.05, 0), (.05, .07), (.1, .14), (.1, .16)], c, eave)
    K.sweep(far, w, K.stack(K.step(.1), K.step(0, .05), K.ogee(.13, .16, 1), K.step(-.26)), c, soffit - .18, ends=False)
    if c == "wall_buff":
        K.dentils(far, w, soffit - .2, c, h=.13, width=.11, d=.09, pitch=.24, out=.04, slots=True, effort=0)
        K.dentils(m, w, soffit - .2, c, h=.13, width=.11, d=.1, pitch=.24, out=.04, effort=1)
        K.modillions(far, w, soffit, c, pitch=.98, d=.42, h=.2, width=.2, out=.24, effort=0)
    else:
        K.modillions(far, w, soffit, c, pitch=.62, d=.44, h=.2, width=.15, out=.22, effort=0)
        K.modillions(m, w, soffit, c, pitch=.62, d=.46, h=.215, width=.165, out=.22, effort=1)
    K.sweep(far, w, K.stack(K.step(.02), K.step(0, .06), K.cyma(.22, .13, 1), K.step(0, .06), K.step(-.15)), c, crown - .34, out=roof["lip"], ends=False)
    K.joints(m, w.out(roof["lip"]), [w.L * k / round(w.L / 1.6) for k in range(1, round(w.L / 1.6))], y0=soffit, y1=crown - .34, mat="kit_soot", width=.012, o=.003)
    if v.ord["cresting"]:
        K.cresting(far, w, crown, h=.42, pitch=.34, mat="ord_iron", kind="spike", out=roof["lip"] - .18, effort=0)
        K.cresting(m, w, crown, h=.44, pitch=.34, mat="ord_iron", kind="spike", out=roof["lip"] - .18, ends=.75, effort=1)
    for f in alleys:
        alley(mesh, b, ctx, v, f, look)


def window(m, far, f, s, r, kind, course, e, sash="kit_white"):
    """A window of the flats: six over one, as it is painted, in a stone or brick head on a stone sill (none where a sill course passes)."""
    K.window(m, f.w, r, "hung", mat=sash, lights=((3, 2), (1, 1)), sill_mat=None if course else "trim_stone", sill_d=.09,
             head_mat=s.brick() if kind == "soldier" else "trim_stone", head_kind=kind, head_h=.24, head_d=.062, effort=e, far=far)


def bow_dress(m, far, w, t, front, ys, look):
    """A bow's foot (moulding, panelled soffit, two consoles under its corners) and the panels under its windows."""
    pts, fs, y = t["pts"], t["facets"], ys[1]
    swept(m, far, pts, K.stack(K.step(.07), K.step(0, .05), K.ovolo(.06, .05), K.step(0, .08), K.step(-.12, .03)), [(.07, 0), (.12, .1), (.12, .19), (0, .22)], "trim_stone", y)
    c = fs[1]
    for u in (.16, c.L - .16):
        K.console(m, w.out(.3), (c.at(u)[0] - w.a[0]) * w.eu[0] + (c.at(u)[1] - w.a[1]) * w.eu[1], y, "trim_stone", h=.36, d=.4, width=.17, effort=2)
    down = K.Wall(w.a, w.b, tops=True)
    a, b = t["u0"] + BOW_S + .32, t["u1"] - BOW_S - .32
    for q in ((a, a + .05, .34, .66), (b - .05, b, .34, .66), (a, b, .34, .39), (a, b, .61, .66)):     # the soffit's panel
        down.box(m, "trim_stone", q[0], q[1], y - .02, y, q[2], q[3], "flrkb")
    for k in range(1, 6):
        s = front.storeys[k]
        r = (s.windows or s.hidden)[0]
        top = r.opening.y0 - (.2 if k in (1, 5) else .14)
        foot = s.y0 + (.27 if k == 1 else .13)
        if top - foot < .2:
            continue
        mat = s.brick() if look["panels"] == "brick" else "trim_stone"
        for f in fs:
            q = K.Rect(.2, f.L - .2, foot, top)
            if f.L > 1.4:
                for x in (0, 1):
                    h = K.Rect(.2 + x * (f.L / 2 - .15), f.L / 2 - .05 + x * (f.L / 2 - .15), foot, top)
                    K.panel(m, f, h, mat, raise_=.03, edge=.05, o=.008, effort=2 if k < 3 else 0)
            else:
                K.panel(m, f, q, mat, raise_=.03, edge=.05, o=.008, effort=2 if k < 3 else 0)


def shopfront(mesh, b, ctx, v, w, i0, i1, p, first, last, look):
    """The shop windows from bay i0 to bay i1 of the glazed base (B_SHOP: glass from px 3 to 64 and from 67 to 128 of every bay): bulkhead,
    slim uprights where the painted ones are, a transom, the shop's door, a blank sign band and a stone pier at each end of the building."""
    m, far, metal = mesh.close, mesh.detail, look["metal"]
    u0, u1 = i0 * p + (.6 if first else 0), i1 * p - (.6 if last else 0)
    sign = G.BLK_SIGNS[G.h32(v.key + "|sign") % len(G.BLK_SIGNS)]
    doors = [(i + 33.5 / 128) * p for i in look["doors"] if i0 <= i < i1]
    ups = [x for x in [(i + px / 128) * p for i in range(i0, i1) for px in (1.5, 65.5)] if u0 + .2 < x < u1 - .2]
    ups += [d + s * .555 for d in doors for s in (-1, 1)]
    r = K.Rect(u0, u1, 0.0, 3.74)
    gaps = [(d - .53, d + .53) for d in doors]
    kw = dict(mullions=sorted((x - u0) / (u1 - u0) for x in ups), transom=3.0, bulkhead=.45, base="blk_bulkhead", doors=gaps)
    K.storefront(m, w, r, metal, cap=.05, beads=True, effort=2, **kw)
    K.storefront(far, w.out(-.015), r, metal, effort=0, **kw)
    for a, c in w.spans(gaps, u0, u1):
        w.box(m, "blk_granite", a, c, -.2, .1, 0, .075, "ft")           # the kerb under the bulkhead
    for d in doors:
        K.door(m, w, d, 0.0, width=.91, style="entrance", mat=metal, frame_mat=metal, transom=.74, handle="pull", metal="kit_steel", kick=True, closed_by=True)
        see_in(mesh, ctx, w, K.Rect(d - .455, d + .455, .02, 2.95), metal, [(d - .4, .055), (d + .4, .055)], [.12, 2.12])
    w.box(mesh, sign, u0, u1, 3.74, 4.2, 0, .1, "fb")
    k = max(1, round((i1 - i0) / 2))
    for j in range(k):
        a, c = u0 + (u1 - u0) * j / k, u0 + (u1 - u0) * (j + 1) / k
        K.sign_panel(m, w.out(.1), K.Rect(a + .12, c - .12, 3.8, 4.13), sign, rim=metal, d=.035, effort=2)
    for end, u in ((first, .3), (last, w.L - .3)):
        if end:
            w.box(mesh, "trim_stone", u - .3, u + .3, -.2, 4.2, 0, .14, "flr")
            K.pilaster(m, w, u, 0.0, 4.2, width=.6, d=.15, base=.42, cap=.3, effort=2)
            w.box(m, "blk_granite", u - .32, u + .32, -.2, .02, 0, .2, "flrt")
            K.panel(m, w.out(.15), K.Rect(u - .19, u + .19, .75, 3.6), "trim_stone", raise_=.02, edge=.035, effort=2)


def entrance(mesh, b, ctx, v, w, u, p, ys, ground):
    """The lobby entrance of an office block or flats, in one bay of the glazed base: stone over the painted shop glass, a glazed pair set back
    in it under a transom light, pilasters, and a stone hood on consoles or a flat metal one on rods. No columns, no names."""
    m, far, look = mesh.close, mesh.detail, BEACON[b.ref]
    metal, st, H, h1 = look["metal"], "trim_stone", .858, 2.84
    a, c, face = u - p / 2, u + p / 2, w.out(.03)
    hole = K.Rect(u - H, u + H, -.2, h1)
    K.clear_lit(ctx, w, K.Rect(a, c, -.2, 4.3))
    K.cut(mesh, ctx, w, [hole])
    w.box(mesh, st, a, u - H, -.2, 4.2, 0, .03, "flr")
    w.box(mesh, st, u + H, c, -.2, 4.2, 0, .03, "flr")
    w.box(mesh, st, u - H, u + H, h1, 4.2, 0, .03, "fb")
    back, q = K.recess(mesh, w, hole, .3, reveal=st, back=None, floor="blk_granite")
    room(mesh, ground, back, u - H, u + H, -.03, h1)
    K.door_bank(m, back, u, "2", 0.0, width=.8, height=2.13, transom=.6, mat=metal, handle="pull")
    see_in(mesh, ctx, back, K.Rect(u - .8, u + .8, .02, 2.78), metal, [(u, .1), (u - .76, .05), (u + .76, .05)], [.12, 2.13], light=(15.4, 24.4), lobby=True)
    back.box(m, "blk_granite", u - H, u + H, -.02, .015, 0, .3 + .12, "ft")           # threshold stone, level with the pavement
    # pilasters on plinths, architrave, frieze
    ew = H + .4
    for s in (-1, 1):
        both(K.pilaster, m, far, face, u + s * (H + .2), 0.0, 3.27, width=.3, d=.12, base=.3, cap=.22)
        face.box(m, "blk_granite", u + s * (H + .2) - .17, u + s * (H + .2) + .17, -.2, .03, 0, .16, "flrt")
    face.box(mesh, st, u - ew, u + ew, 3.27, 3.62, 0, .13, "flrb")
    K.sweep(m, face.returns(u - ew, u + ew, .13), K.stack(K.step(.02), K.step(0, .07), K.step(.015), K.step(0, .05), K.step(-.035)), st, 3.27, ends=False)
    number = b.tags.get("addr:housenumber", "")
    if number.isdigit():
        K.numerals(m, face, u, 3.5, number, h=.13, mat="kit_bronze", o=.14, effort=2)
    else:
        K.panel(m, face, K.Rect(u - .7, u + .7, 3.42, 3.59), st, raise_=.02, edge=.03, o=.13, effort=2)
    if v.ord["hood"] == "metal":
        K.canopy(mesh, w, u - ew - .12, u + ew + .12, 3.62, depth=1.05, thick=.15, mat="trim_metal", edge=metal, seams=1.2, lamps=2, rods=2, rise=.34, rod_mat="kit_black",
                 ctx=ctx, small=m, effort=2)
    else:
        line = face.returns(u - ew, u + ew, .13)
        K.sweep(mesh, line, K.cornice_profile(.24, .24, 0), st, 3.62, ends=False)
        K.sweep(m, line, K.cornice_profile(.255, .26, 2), st, 3.62, ends=False)
        for s in (-1, 1):
            K.console(m, face.out(.13), u + s * (ew - .13), 3.63, st, h=.34, d=.2, width=.16, effort=2)
    # on the stone beside it: a lantern each side, the entry panel, a key safe, the fire connection
    x = (H + .4 + p / 2) / 2
    for s in (-1, 1):
        lamp(m, ctx, face, u + s * x, 2.3, metal, square=v.ord["hood"] == "metal")
        face.box(m, "blk_granite", u + s * x - (p / 2 - H - .4) / 2 + .0, u + s * x + (p / 2 - H - .4) / 2, -.2, .42, 0, .035, "ftlr")
    K.intercom(m, face, u + x, 1.38, mat="kit_alum" if metal != "kit_bronze" else "kit_brass")
    K.cabinet(m, face, u - x - .085, u - x + .085, 1.52, 1.72, d=.07, mat="kit_iron", effort=2)      # the key safe
    K.sprinkler_connection(m, face, u - x, .78)
    K.ashlar(m, face, a, u - H - .36, .42, 4.18, course=.47, block=3.0, effort=1)
    K.ashlar(m, face, u + H + .36, c, .42, 4.18, course=.47, block=3.0, effort=1)


# ---- service walls ----------------------------------------------------------------------------------

def blanked(mesh, ctx, f, s, r):
    """Plain wall, the whole storey high, over a painted window that makes way for a door or a louvre; its light goes out."""
    K.clear_lit(ctx, f.w, r.painted.grow(.05))
    w, V, (a, b) = f.w, s.uv[2:], G.blank_u(s.band)
    u0, u1 = max(0.0, r.painted.u0 - .12), min(w.L, r.painted.u1 + .12)
    mesh.face(s.mat, [w.P(u0, s.y0, .012), w.P(u1, s.y0, .012), w.P(u1, s.y1, .012), w.P(u0, s.y1, .012)], [(a, V[0]), (b, V[0]), (b, V[1]), (a, V[1])])


def grille(m, far, w, r):
    """A louvre over a blanked window; for the distance a plain sheet that stays behind its blades."""
    K.louvre(m, w.out(.034), r, "kit_steel", pitch=.075, effort=2)
    w.rect(far, "kit_steel", r.u0 + .02, r.u1 - .02, r.y0 + .02, r.y1 - .02, .03)


def service_door(mesh, ctx, f, u, wide=.95, leaves=1, y=0.0, style="flush", mat="kit_grey", height=2.13, o=.012):
    """A steel door on a back wall with its lamp and the bell beside it, o out from the wall: on the plain strip of blanked()."""
    m, w = mesh.close, f.w.out(o)
    r = K.door(m, w, u, y, width=wide, height=height, leaves=leaves, style=style, mat=mat, frame_mat=mat, handle="lever", metal="kit_steel", kick=True, closed_by=True, far=mesh.detail)
    w.box(m, "trim_stone", r.u0 - .1, r.u1 + .1, r.y1, r.y1 + .16, 0, .05, "flrb")
    K.wall_pack(m, w, u, r.y1 + .52)
    K.glow(ctx, w, K.Rect(u - .12, u + .12, r.y1 + .42, r.y1 + .52), o=.16, on=16.0, off=31.0)
    K.bell_push(m, w, r.u1 + .22, 1.25, "kit_steel")
    return r


def meters(m, w, u, n=3, y=1.45, top=3.0):
    """A row of electric meters on one trough, the first centred on u, fed by a pipe that goes through the wall at `top`."""
    for i in range(n):
        K.electric_meter(m, w, u + i * .34, y, rise=.0 if i else .55, effort=2 if i == 0 else 1)
    K.cabinet(m, w, u - .16, u + (n - 1) * .34 + .16, y - .62, y - .36, d=.12, mat="kit_grey", effort=1)
    K.conduit(m, w, [(u, y + .5), (u, top)], effort=2, box_at_end=True)


def alley(mesh, b, ctx, v, f, look):
    """A back or side wall of the Beacon Street block on the service alley: sash and sills, and what a building keeps at its back."""
    m, far, w, L = mesh.close, mesh.detail, f.w, f.w.L
    s0 = f.storeys[0]
    back = w.n[1] > .5                                       # the north wall, against the two ends
    n = len(s0.windows)
    big = L > 20
    use = {}                                                 # window -> what stands there instead
    if back:
        use[n // 2 if n < 5 else 1] = "door"
        if big:
            use[n - 2] = "door"
            use[n // 2] = "freight" if b.ref == "way/29559484" else "louvre"
            use[n // 2 + 1] = "louvre"
    else:
        use[n - 2] = "door"
        use[2], use[3] = "louvre", "louvre"
    gaps, vents, spots = [], [], list(s0.windows)
    for i, what in use.items():
        r = spots[i]
        blanked(mesh, ctx, f, s0, r)
        s0.windows.remove(r)
        if what == "louvre":
            grille(m, far, w, K.Rect(r.u - .6, r.u + .6, 1.7, 2.75))
            vents.append(r.u)
            continue
        wide = what == "freight"
        q = service_door(mesh, ctx, f, r.u, 1.15 if wide else .95, 2 if wide else 1, style="flush" if wide else "vision", height=2.45 if wide else 2.13,
                         mat=K.pick(b, f"door{i}", "kit_grey", "kit_green", "kit_black"))
        gaps.append((q.u0 - .02, q.u1 + .02))
        if wide:
            for s, x in ((-1, q.u0 - .02), (1, q.u1 + .02)):
                K.corner_guard(m, w, x, -s, 0.0, 1.2, o=.09, back=.09, stripes="kit_yellow")
    for s in f.storeys:
        for r in s.windows:
            if s.k == 0:
                K.window(m, w, r, "casement", mat="kit_white", head_kind="splayed", head_mat="trim_stone", head_h=.24, head_d=.06, sill_d=.1, effort=1, far=far)
            else:
                K.window(m, w, r, "hung", mat="kit_white", lights=(2, 1), sill_d=.09, head_h=.2, head_d=.062, effort=(1, 2, 1, 1, 0, 0)[min(s.k, 5)], far=far if s.k < 3 else None)
    base = K.water_table_profile(.45, .07, .1)
    for a, c in w.spans(gaps):
        swept(m, far, w.part(a, c), base, [(.07, -.2), (.07, .35), (0, .45)], "blk_granite", 0.0)
        w.box(m, "blk_granite", a, c, -.2, .02, 0, .07, "f")
    swept(m, far, w, K.string_profile(.26, .09, 1), [(.08, 0), (.08, .24), (0, .26)], "trim_stone", f.ys[1] - .13)
    # pipes at the party lines, meters, gas, a tap, conduit
    top = K.roofline(v)["soffit"] - .05
    for u in ((.32, L - .32) if big else (.32,)):
        K.downspout(m, w, u, top, foot=.42, over=[(f.ys[1] - .13, f.ys[1] + .13, .09)], hopper=True, mat="kit_lead", effort=1)
        K.downspout(far, w.out(-.012), u, top, foot=.42, mat="kit_lead", effort=0)
    busy = [(r.opening.u0 - .14, r.opening.u1 + .14) for r in s0.windows] + [(a - .12, c + .42) for a, c in gaps]
    busy += [(x - .72, x + .72) for x in vents] + [(u - .16, u + .16) for u in ((.32, L - .32) if big else (.32,))]
    free = sorted(((a, c) for a, c in w.spans(busy, .1, L - .1) if c - a > .7), key=lambda q: (-round(q[1] - q[0], 1), abs(q[0] + q[1] - L)))
    mid = [(a + c) / 2 for a, c in free]                     # the widest stretches of plain wall first, clear of sills, pipes and bells
    n = min(3 if big else 2, 1 + int((free[0][1] - free[0][0] - .4) / .34))
    meters(m, w, mid[0] - (n - 1) * .17, n)
    K.gas_meter(m, w, mid[1] - .03)
    if len(free) > 2:
        K.hose_bib(m, w, mid[2], .72)
        K.camera(m, w, mid[2], 4.1, to=1)
    if len(free) > 3:                                        # up between two windows, then along over their lintels
        K.conduit(m, w, [(mid[3], .9), (mid[3], 4.16), (min(L - .6, mid[3] + 4.2), 4.16)], box_at_end=True, effort=1)
    for s in f.storeys[1:3]:
        for a, c in s.piers(.3)[1::3]:
            if K.rng(b, f"vent{s.k}{a:.1f}").random() < .45:
                K.vent_hood(m, w, (a + c) / 2, s.y0 + .5, mat="kit_steel", effort=1)


# ---- 627 Commonwealth Avenue and its neighbour ------------------------------------------------------

def shop(mesh, b, ctx, v):
    """A low brick shop: the glazed front with its recessed door (shops_auto_recess), a blank fascia, plain brickwork over it, a service back."""
    m, far, look = mesh.close, mesh.detail, SHOPS[b.ref]
    metal, st, fascia = look["metal"], "trim_stone", look["fascia"]
    faces = K.painted(mesh, ctx)
    glazed = [f for f in faces if f.storeys[0].band == G.B_SHOP]
    n = glazed[0].w.n
    upper = next(f for f in faces if f.y0 > 3 and f.w.n[0] * n[0] + f.w.n[1] * n[1] > .99 and f.storeys[0].band != G.B_SHOP)
    w, L = upper.w, upper.w.L
    at = lambda f: K.on(w, [f.w.P(0, 0), f.w.P(f.w.L, 0)])[:2]
    over = next(f for f in glazed if len(f.storeys) > 1)     # the wall under and over the recess
    (u0, u1), yh = at(over), over.storeys[-1].y0
    uc, deep = (u0 + u1) / 2, G.SHOPS_RECESS_D
    yc = upper.y0                                           # 4.4: the top of the glazed storey
    ysign = yc - (yc + .2) * 12 / 64

    # out: the plain frames of the front and of the recess, its bulkhead, its door
    def old(mat, pts):
        a, c, y0, y1, o0, o1 = K.on(w, pts)
        front = -.05 < o0 and .004 < o1 < .3 and y1 < ysign + .1 and a > -.1 and c < L + .1
        door = -deep + .004 < o1 < -.02 and o0 > -deep - .02 and a > u0 - .02 and c < u1 + .02 and y1 < yh + .1 and c - a > .001 and not (a < u0 + .01 and o1 - o0 > .5) and not (c > u1 - .01 and o1 - o0 > .5)
        return front or door
    K.take(mesh, ctx, old, "detail")
    K.take(mesh, ctx, lambda mat, pts: mat in ("blk_bulkhead", "blk_frame", "glass_dark") and old(mat, pts), "main")
    end = .6
    ups = [(i + px / 128) * L / 2 for i in range(2) for px in (1.5, 65.5)]
    for a, c in ((end, u0), (u1, L - end)):
        if c - a < .3:
            continue
        r = K.Rect(a, c, 0.0, ysign + .02)
        kw = dict(mullions=[(x - a) / (c - a) for x in ups if a + .25 < x < c - .25] or 0, transom=yh + .03, bulkhead=.5, base="blk_bulkhead")
        K.storefront(m, w, r, metal, cap=.05, beads=True, effort=2, **kw)
        K.storefront(far, w.out(-.015), r, metal, effort=0, **kw)
        w.box(m, "blk_granite", a, c, -.2, .1, 0, .08, "ftlr")
        k = 4 if c - a > 2 else 2                            # small lights over the transom
        for i in range(1, k * 2):
            x = a + (c - a) * i / (k * 2)
            if all(abs(x - q) > .12 for q in ups):
                w.box(m, metal, x - .014, x + .014, yh + .05, ysign - .02, 0, .06, "flr")
    w.box(m, metal, u0, u1, yh, yh + .06, 0, .09, "fb")
    K.clear_lit(ctx, w, K.Rect(u0, u1, yh, ysign))           # a panelled board closes the front over the way in, with the number on it where there is one
    w.box(mesh, metal, u0, u1, yh + .02, ysign + .02, 0, .03, "f")
    K.panel(m, w, K.Rect(u0 + .07, u1 - .07, yh + .11, ysign - .04), metal, raise_=.03, edge=.05, fielded=True, o=.03, effort=2)
    number = b.tags.get("addr:housenumber", "")
    if number.isdigit():
        K.numerals(m, w, uc, (yh + ysign) / 2 + .1, number, h=.2, mat="kit_brass", o=.078)
    # the recess: glazed returns, door with side lights, a lamp in the soffit, a mat
    for q in (K.Wall(w.at(u0), w.at(u0, -deep)), K.Wall(w.at(u1, -deep), w.at(u1))):
        r = K.Rect(.02, deep - .02, .02, yh)
        K.take(mesh, ctx, lambda mat, pts: mat == "glass_dark" and max(abs(o) for o in K.on(q, pts)[4:]) < .02 and K.on(q, pts)[1] - K.on(q, pts)[0] > .5, "main")
        room(mesh, over.storeys[0].mat, q, 0, q.L, .26, yh, shop=True)
        K.storefront(m, q, r, metal, mullions=0, bulkhead=.48, base="blk_bulkhead", effort=2)
    back = w.out(-deep)
    K.clear_box(mesh, ctx, back.out(.004), K.Rect(u0 - .02, u1 + .02, -.02, yh + .02), proud=.5, tiers=("detail",))
    side = max(.12, (u1 - u0 - .91 - 4 * .055 - .02) / 2)
    d = K.door(m, back, uc, .02, width=.91, style="entrance", mat=metal, frame_mat=metal, side=side, transom=yh - 2.13 - .02 - .11, handle="pull", metal="kit_steel", kick=True, closed_by=True)
    room(mesh, over.storeys[0].mat, back.out(.004), d.u0, d.u1, .02, yh, shop=True)
    see_in(mesh, ctx, back, K.Rect(d.u0 + .02, d.u1 - .02, .03, yh - .06), metal, [(uc - .455, .05), (uc + .455, .05)], [.12, 2.15], light=(15.2, 22.0))
    K.downlight(m, w, uc, -.5, yh, ctx=ctx)
    up = K.Wall(w.a, w.b, tops=True)
    up.box(m, "kit_rubber", uc - .5, uc + .5, .02, .034, -.85, -.25, "tflr")
    # the fascia: a blank board in a slim frame under a moulded cap
    K.sign_panel(m, w.out(.1), K.Rect(end + .06, L - end - .06, ysign + .1, yc - .12), fascia, rim=metal, d=.04)
    run = K.Wall(w.a, w.at(L + .09)) if b.ref == "relation/9686033" else w         # on over the slot to the neighbour
    swept(m, far, run, K.stack(K.step(.02), K.step(0, .03), K.ogee(.07, .06), K.step(.02), K.step(-.1)), [(.0, 0), (.1, .08), (.1, .1), (0, .1)], st, yc - .155, out=.1)
    K.sweep(m, run, K.stack(K.step(.012), K.step(0, .05), K.cyma(.08, .05), K.step(0, .03), K.step(-.062)), st, yc - .04, out=.24, ends=False)
    K.joints(m, w.out(.24), [L * k / 5 for k in range(1, 5)], y0=yc - .06, y1=yc + .14, mat="kit_mortar", o=.016)
    K.flashing(m, w, yc + .14, h=.12, effort=1)
    for u in (.3, L - .3):
        K.pilaster(m, w, u, 0.0, ysign + .04, width=.6, d=.152, base=.4, cap=.26, effort=2)
        w.box(m, "blk_granite", u - .31, u + .31, -.2, .02, 0, .2, "flrt")
    # the brickwork over it
    brick = upper.storeys[0].brick()
    y0, y1 = yc + .42, K.roofline(v)["soffit"] - .55
    for u in (.24, L - .24):
        w.box(mesh, brick, u - .24, u + .24, yc + .14, y1 + .3, 0, .07, "flr")
    k = 1 if b.ref == "relation/9686032" else 3
    for i in range(k):
        a, c = .8 + (L - 1.6) * i / k + (.1 if i else 0), .8 + (L - 1.6) * (i + 1) / k - (.1 if i < k - 1 else 0)
        r = K.Rect(a, c, y0 + .15, y1 - .1)
        K.trim(m, w, K.around(r, "ring"), [(0, 0), (0, .03), (.07, .03), (.075, .055), (.15, .055), (.15, 0)], brick, closed=True)
        K.trim(far, w, K.around(r, "ring"), [(0, .035), (.15, .035)], brick, closed=True)
        for x, y in ((r.u0 - .02, r.y0 - .02), (r.u1 + .02, r.y0 - .02), (r.u0 - .02, r.y1 + .02), (r.u1 + .02, r.y1 + .02)):
            K.panel(m, w, K.Rect(x - .11, x + .11, y - .11, y + .11), st, raise_=.075, fielded=True, edge=.03)
    K.corbel_table(m, w, y1 + .545, brick, h=.32, d=.12, pitch=.42, steps=3, effort=1)
    K.sweep(far, w, [(0, 0), (.1, .16), (.1, .24)], brick, y1 + .3, ends=False)
    rl = K.roofline(v)
    K.coping(m, w.out(rl["lip"]), rl["top"], width=.42, over=.03, h=.06, every=.9, effort=1)
    if look["awning"]:                                       # an awning wound in: its box, end plates and folded arms, no cloth out
        for a, c in ((end + .05, u0 - .02), (u1 + .06, L - end - .05)):
            if c - a < 1.0:
                continue
            w.bracket(m, "kit_grey", [(.09, ysign - .2), (.22, ysign - .2), (.27, ysign - .12), (.24, ysign - .02), (.09, ysign)], a, c)
            w.box(m, "kit_canvas", a + .03, c - .03, ysign - .245, ysign - .2, .2, .23, "flrkb")
            for x in (a, c - .03):
                w.box(m, "kit_steel", x, x + .03, ysign - .23, ysign + .01, .08, .28, "flrb")
            w.box(m, "kit_steel", a + .06, c - .06, ysign - .225, ysign - .2, .12, .15, "fb")
    else:
        for i in range(3):
            u = L * (i + .5) / 3
            sign_lamp(m, w, u, yc + .42, .6, .12, metal, .17)
            K.glow(ctx, w, K.Rect(u - .13, u + .13, yc + .16, yc + .23), o=.62, on=15.6, off=23.5)
    if b.ref == "relation/9686033":                          # the slot to its neighbour, 8 cm of sky, closed with the same bands
        for mat, a, c, o in (("wall_brick", -.2, rl["top"] - .02, .0), (st, -.2, ysign, .13), (st, ysign, yc + .08, .115), (st, yc - .06, yc + .14, .24), (rl["trim"], rl["soffit"], rl["top"], rl["lip"])):
            w.box(mesh, mat, L - .02, L + .1, a, c, -.3, o, "ft" if mat == rl["trim"] else "fb" if o == .24 else "f")
        w.box(m, st, L - .02, L + .1, rl["top"] - .01, rl["top"] + .056, -.3, rl["lip"] + .027, "f")
    for f in faces:
        if f.w.n[0] * n[0] + f.w.n[1] * n[1] < -.9 and f.y0 < 1 and f.w.L > 3:
            shop_back(mesh, b, ctx, v, f, rl, look)


def shop_back(mesh, b, ctx, v, f, rl, look):
    """The shop's wall on the service alley: a steel door, two high windows, a vent, meters, and the roof's drain."""
    m, far, w, L = mesh.close, mesh.detail, f.w, f.w.L
    left = look["awning"]
    x = lambda u: u if left else L - u
    K.clear_box(mesh, ctx, w, K.Rect(-.2, L + .2, -.4, rl["soffit"]), proud=.7)
    if left:                                                 # the slot between the two, on this side: the same bricks
        top = f.storeys[-1].y1
        for st in f.storeys:
            (a, c), V = G.blank_u(st.band), st.uv[2:]
            mesh.wall(st.mat, w.at(-.1), w.at(0.0), st.y0, st.y1, (a, a + (c - a) * .03, *V))
        for mat, a, c, o in (("wall_brick", top, rl["soffit"], 0.0), (rl["trim"], rl["soffit"] - .02, rl["top"] + .005, rl["lip"] + .005)):
            w.box(mesh, mat, -.1, .02, a, c, -.3, o, "ft" if mat == rl["trim"] else "f")
    d = service_door(mesh, ctx, f, x(1.5), .95, style="flush", mat="kit_grey" if left else "kit_green", o=0)
    for a, c in w.spans([(d.u0 - .02, d.u1 + .02)]):
        K.sweep(m, w.part(a, c), K.water_table_profile(.42, .06, .08), "blk_granite", 0.0)
        w.box(m, "blk_granite", a, c, -.2, .02, 0, .06, "f")
    for u in (x(3.3), x(4.7)):
        r = K.opening(u - .45, u + .45, 2.35, 3.15, frame=.05)
        w.rect(mesh, "glass_dark", r.opening.u0, r.opening.u1, r.opening.y0, r.opening.y1, .006)
        K.window(m, w.out(.006), r, "steel", mat="kit_black", cols=3, rows=2, head_kind="soldier", head_mat=f.storeys[0].brick(), sill_mat="trim_stone", effort=2, far=far)
        G._lit_quad(ctx, w.a, w.b, w.n, .01, (r.u0) / L, (r.u1) / L, r.y0, r.y1, "lit_cool", [(15.5, 22.0)])
    meters(m, w, x(5.7) - .17, 2, top=2.7)
    K.gas_meter(m, w, x(2.6))
    K.vent_hood(m, w, x(4.0), 3.6, width=.5, h=.4, d=.25)
    K.louvre(m, w, K.Rect(x(2.45) - .3, x(2.45) + .3, 3.4, 3.8), pitch=.06, depth=.04)
    u = x(L - .4)
    y = rl["soffit"] - .3
    K.scupper(m, w, u, y)
    K.downspout(m, w, u, y - .1, foot=.42, mat="kit_lead", effort=2)
    K.camera(m, w, x(.6), 3.3, to=1 if left else -1)
    K.conduit(m, w, [(x(5.7) - .17, 2.7), (x(5.7) - .17, 4.6), (x(3.4), 4.6)], effort=1, box_at_end=True)


# ---- 708 to 714 Commonwealth Avenue -----------------------------------------------------------------

BASE, FLOOR2, WALL, EAVE = .47, 3.75, 7.2, 7.7     # m: top of the stone base (and the parlour floor), the belt course, the frieze, the foot of the roof
RUN, RIDGE = .95, 10.3                            # the mansard: how far it leans back, and its flat top (OSM: two storeys and a roof storey)
CORNICE = [(0, 0), (.05, 0), (.05, .16), (.34, .2), (.34, .26), (.4, .42), (.4, .47), (0, .5)]


def painted_strip(mesh, ctx, v, w, y0, y1, k, mat, wins):
    """One storey of plain brick along the Wall w with windows of the old sash band at `wins`, [(centre, metres a pixel)]: each keeps its own
    size, whatever the length of the wall."""
    band = G.B_BRICK
    (vb, vt), (b0, b1) = G.band_v(band), G.blank_u(band)
    s0 = 0.0
    for u, s in sorted(wins):
        a, c = u - 34 * s, u + 34 * s
        if a > s0 + .005:
            mesh.wall(mat, w.at(s0), w.at(a), y0, y1, (b0, b1, vb, vt))
        mesh.wall(mat, w.at(a), w.at(c), y0, y1, (30 / G.TEX_W, 98 / G.TEX_W, vb, vt))
        G.light_windows(ctx, v, band, w.at(u - 64 * s), w.at(u + 64 * s), y0, y1, 1, w.n, floor=k)
        s0 = c
    if w.L > s0 + .005:
        mesh.wall(mat, w.at(s0), w.b, y0, y1, (b0, b1, vb, vt))


def terrace_house(mesh, v, ctx, exclude):
    """The massing of one of the four houses: a stone base, two brick storeys with a canted bay to the roof (the outline has it), a slate
    mansard with two dormers in front, fire walls and chimneys on the party lines, and the door in the flat wall beside the bay."""
    look = TERRACE[v.key]
    v.edges = G.party_edges(v, ctx, exclude)
    raw, flags = v.rings[0], v.edges[0]
    ring = G.offset_ring_var(raw, [-G.SHARED_INSET if f[2] else G.wall_out(v.top) for f in flags])
    n, c = len(ring), look["corner"]
    pt = lambda i: ring[(c + i) % n]
    front = [pt(i) for i in range(6)]                       # party line, foot of the bay, its two corners, its other foot, party line
    chord = K.Wall(front[0], front[5])
    over = look.get("over", (.04, .04))
    front[0], front[5] = chord.at(-over[0]), chord.at(chord.L + over[1])  # up to the middle of the party walls: no slot between the fronts
    chord = K.Wall(front[0], front[5])
    back = [pt(i) for i in range(5, n + 1)]                 # round the back, from one party line to the other
    mat = G.facade_mats(v)[5]
    brick = K.Storey(chord, FLOOR2, WALL, (.03, .19, *G.band_v(G.B_BRICK)), mat).brick()
    blank = (*G.blank_u(G.B_BRICK), *G.band_v(G.B_BRICK))

    walls = K.bow(front)
    stub, east, mid, west, flat = walls
    fl = (flat.L + .04 - over[1]) / 2                        # the door: in the middle between the bay and the party line
    plan = [(stub, (), ()), (east, ((east.L / 2, .0132),), ((east.L / 2, .0132),)), (mid, ((mid.L / 2, .0185),), ((mid.L / 2, .0185),)),
            (west, ((west.L / 2, .0132),), ((west.L / 2, .0132),)), (flat, (), ((fl, .0165),))]
    rear, info = [], []
    for i in range(5, n):
        p, q = pt(i), pt(i + 1)
        w = K.Wall(p, q)
        if flags[(c + i) % n][0]:
            mesh.wall("wall_brick", p, q, -.2, EAVE)
            continue
        if w.L > 6:
            up, low, door = [w.L * t for t in (.17, .5, .83)], [w.L * .17, w.L * .5], w.L * .83
        elif w.L > 4:
            up, low, door = [w.L * .27, w.L * .73], [w.L * .27], w.L * .73
        elif w.n[0] * chord.n[0] + w.n[1] * chord.n[1] < -.9:
            up, low, door = [w.L * .5], [w.L * .5], None
        else:
            up, low, door = [], [], None
        plan.append((w, [(u, .0165) for u in low], [(u, .0165) for u in up]))
        rear.append((w, door))
    for w, low, up in plan:
        mesh.wall("blk_granite", w.a, w.b, -.2, BASE)
        painted_strip(mesh, ctx, v, w, BASE, FLOOR2, 0, mat, low)
        painted_strip(mesh, ctx, v, w, FLOOR2, WALL, 1, mat, up)
        mesh.wall(mat, w.a, w.b, WALL, EAVE, blank)

    # the roof: the slates of front and back, the flat over them, the ends at the party lines
    line = front
    K.sweep(mesh, line, CORNICE, "trim_stone", EAVE - .47, ends=(False, over[1] < 0), tops=True)
    e0, e1 = back[-2], back[1]                              # the rear corners on the east and the west party line
    if n > 8:                                              # 710: a wing behind; its roof is flat, the mansard ends at the common back line
        far = K.Wall(back[3], back[4])
        s = K.Wall(back[0], back[1])
        d = s.eu[0] * far.eu[1] - s.eu[1] * far.eu[0]
        t = ((far.a[0] - s.a[0]) * far.eu[1] - (far.a[1] - s.a[1]) * far.eu[0]) / d
        e0, e1 = back[4], s.at(t)
        wing = [e1, back[1], back[2], back[3]]
        mesh.flat("roof_dark", [G.oriented(wing, True)], EAVE, True)
        parapet = [e1, back[1], back[2], back[3]]
        K.sweep(mesh, parapet, [(0, 0), (0, .3)], brick, EAVE, ends=False)
        K.sweep(mesh, parapet, [(0, .3), (.05, .3), (.05, .39), (-.27, .39), (-.27, 0)], "trim_stone", EAVE, ends=False, tops=True)
    sides = K.Wall(front[0], e0), K.Wall(front[5], e1)      # from front to back, along each party line
    f0, r0 = sides[0].at(RUN), sides[0].at(sides[0].L - RUN)
    f1, r1 = sides[1].at(RUN), sides[1].at(sides[1].L - RUN)
    P = lambda p, y: (p[0], y, -p[1])
    mesh.face("slate", [P(front[0], EAVE), P(front[5], EAVE), P(f1, RIDGE), P(f0, RIDGE)])
    mesh.face("slate", [P(e1, EAVE), P(e0, EAVE), P(r0, RIDGE), P(r1, RIDGE)])
    mesh.flat("roof_dark", [G.oriented([f0, f1, r1, r0], True)], RIDGE, True)
    if n <= 8:
        K.sweep(mesh, K.Wall(e1, e0), [(0, 0), (.22, .1), (.22, .3), (0, .32)], "trim_stone", EAVE - .3, ends=False, tops=True)
    neighbours = [flags[(c - 1) % n], flags[(c + 5) % n]]
    fire = []
    for i, (sd, nb) in enumerate(zip(sides, neighbours)):
        if nb[1] > 12:                                      # a taller house: the slates run up to its wall
            continue
        q = K.Wall(sd.a, sd.b) if i else K.Wall(sd.b, sd.a)   # the inner face looks at this house's own roof
        q = K.Wall(q.a, q.b, tops=True)
        if (q.n[0] * chord.eu[0] + q.n[1] * chord.eu[1]) * (1 if i == 0 else -1) < 0:
            q = K.Wall(q.b, q.a, tops=True)
        prof = [(0, EAVE - .1), (q.L, EAVE - .1), (q.L, EAVE + .42), (q.L - RUN - .05, RIDGE + .32), (RUN + .05, RIDGE + .32), (0, EAVE + .42)]
        q.slab(mesh, brick, prof, -.04, .17)
        fire.append((q, prof))
        if i == 0 or not fire[:-1]:
            u = q.L * (.36 if i == 0 else .62)
            q.box(mesh, brick, u - .5, u + .5, EAVE + 1, RIDGE + 1.35, -.04, .42, "flrkt")
            v.__dict__.setdefault("stacks", []).append((q.at(u, .19), q.eu))
    # the bay's own low roof, from its cornice up to the slates
    mit = K._mitres(front, False)
    out = [(p[0] + m_[0] * .4, p[1] + m_[1] * .4) for p, m_ in zip(front, mit)]
    lean = lambda y: -(y - EAVE) * RUN / (RIDGE - EAVE)
    U = lambda p: (p[0] - chord.a[0]) * chord.eu[0] + (p[1] - chord.a[1]) * chord.eu[1]
    y1 = EAVE + .62
    q1, q2 = chord.at(U(front[2]) + .1, lean(y1)), chord.at(U(front[3]) - .1, lean(y1))
    y0 = EAVE + .03
    for quad in ([P(out[1], y0), P(out[2], y0), P(q1, y1), P(front[1], y0)], [P(out[2], y0), P(out[3], y0), P(q2, y1), P(q1, y1)], [P(out[3], y0), P(out[4], y0), P(front[4], y0), P(q2, y1)]):
        for tri in ((0, 1, 2), (0, 2, 3)):
            mesh.face("slate", [quad[j] for j in tri])
    door_u = U(flat.at(fl))
    dorm = [(U(mid.at(mid.L / 2)), .8), (door_u, .5)]
    dw = chord.out(-.2)
    for u, _ in dorm:
        K.dormer(mesh, dw, u, EAVE + .75, width=1.1, h=1.35, back=.95, roof=look["dormer"], rise=.32, mat="trim_white", kind=None, effort=0)
        room = G._room_schedule(K.rng(v.key, f"dormer{u:.1f}"), v.use)
        if room and ctx.lit is not None:
            G._lit_quad(ctx, dw.at(u - .3), dw.at(u + .3), dw.n, -.045, 0.0, 1.0, EAVE + .95, EAVE + 1.95, "lit_warm", [(room[0], room[1])])
    c0 = G.obb(raw)
    mesh.box("hatch", c0[0], c0[1], .45, .55, RIDGE, RIDGE + .4, top_mat="hatch")

    v.house = dict(chord=chord, last=over[1] < 0, walls=walls, flat=flat, door_u=fl, rear=rear, line=line, brick=brick, fire=fire, dorm=[u for u, _ in dorm], dw=dw, slopes=(K.Wall(front[0], front[5]), K.Wall(e1, e0)),
                   bay=(front, out, q1, q2, y0, y1), sides=sides, ell=n > 8)
    e = {"a": flat.a, "b": flat.b, "L": flat.L, "n": flat.n, "mid": flat.at(fl)}
    G.door_note(v, e, flat.at(fl), .455, BASE, BASE + 2.13, "row")
    ctx.record(raw, v.base, EAVE)
    return 10.5


def terrace(mesh, b, ctx, v):
    m, far, h, look = mesh.close, mesh.detail, v.house, TERRACE[b.ref]
    faces = K.painted(mesh, ctx)
    chord, flat, brick, st = h["chord"], h["flat"], h["brick"], "trim_stone"
    front = lambda f: f.w.n[0] * chord.n[0] + f.w.n[1] * chord.n[1] > .3
    paint = "kit_white"
    for f in faces:
        for s in f.storeys:
            for r in s.windows:
                fr = front(f)
                K.window(m, f.w, r, "hung", mat=paint, lights=(2, 1), head_kind=("cap" if s.y0 < 3 else "splayed") if fr else "soldier", head_h=.24 if fr else .2, head_d=.085,
                         head_mat=st if fr else brick, sill_h=.11, sill_d=.1, effort=2 if fr or s.y0 < 3 else 1, far=far if fr else None)
                if fr:                                      # panel brick: a sunk-looking panel under every front window
                    y = r.opening.y0 - .11
                    q = K.Rect(r.opening.u0 - .02, r.opening.u1 + .02, max(s.y0 + (.1 if s.y0 < 3 else .16), y - .52), y - .07)
                    K.trim(m, f.w, K.around(q, "ring"), [(0, 0), (0, .035), (.05, .045), (.07, .045), (.07, 0)], brick, closed=True)
                    f.w.box(m, K.laid(brick), q.u0, q.u1, q.y0, q.y0 + .004, 0, .035, "t")   # its ledge without the game's joints, which run askew there
                    if s.y0 > 3 and q.w > .8:
                        K.panel(m, f.w, K.Rect(q.u - .13, q.u + .13, (q.y0 + q.y1) / 2 - .1, (q.y0 + q.y1) / 2 + .1), brick, raise_=.03, fielded=True, edge=.04)

    # the door: set back a little in the flat wall, up three granite steps
    u, w = h["door_u"], flat
    hole = K.Rect(u - .51, u + .51, BASE, BASE + 2.66)
    K.cut(mesh, ctx, w, [hole])
    back, _ = K.recess(mesh, w, hole, .18, reveal="trim_white", back="glass_dark", floor="blk_granite")
    d = K.door(m, back, u, BASE, width=.91, style=look["leaf"], mat=look["door"], frame_mat=paint, transom=.42, handle="knob", metal="kit_brass", slot=True, sill_mat="kit_brass", far=far)
    r = K.Rect(u - .51, u + .51, BASE, BASE + 2.66)
    head = K.door_case(m, w, r, look["hood"], st, width=.17, d=.1)
    w.box(far, st, u - .72, u + .72, r.y1 + .05, r.y1 + .5, 0, .16, "fb")
    if look["hood"] != "hood":                               # a flat board between the pilasters and the reveal, where bricks would show
        for a, c in ((u - .57, u - .505), (u + .505, u + .57)):
            w.box(m, "trim_white", a, c, BASE, r.y1 + .02, 0, .035, "flr")
        w.box(m, "trim_white", u - .505, u + .505, r.y1 - .005, r.y1 + .02, 0, .035, "fb")
    number = b.tags.get("addr:housenumber", "")
    if number.isdigit():
        K.numerals(m, back, u, d.y1 - .27, number, h=.14, mat="kit_brass", o=.045)
    tiles(ctx, back, K.Rect(u - .4, u + .4, d.y1 - .45, d.y1 - .08), .034, 16.2, 25.0, "lit_warm")
    side = 1 if flat.L - u > u - .01 else -1
    K.steps(mesh, w, u - .78, u + .78, BASE, 3, effort=0)
    K.nosings(m, w, u - .78, u + .78, [(.35, BASE), (.65, BASE * 2 / 3), (.95, BASE / 3)])
    for s in (-1, 1):
        path = [(u + s * .72, BASE, .04), (u + s * .72, BASE, .35), (u + s * .72, BASE / 3, .93)]
        K.railing(m, w, path, h=.9, mat="kit_iron", newels="ends", newel=.05, newel_top="ball" if look["hood"] != "hood" else "urn", low=.1)
        for p, q in zip(path, path[1:]):                   # the hand rail as it is seen from across the street
            K.tube(far, w, [(p[0], p[1] + .9, p[2]), (q[0], q[1] + .9, q[2])], K.flat_section(.045, .02), "kit_iron", caps=False)
    lamp(m, ctx, w, u + .92 * (1 if b.ref in ("way/1189253163", "way/1189253164") else -1), 2.45, "kit_black", h=.36, o=.16, square=look["hood"] == "hood")
    K.bell_push(m, w, u - .86, BASE + 1.15, "kit_brass")
    K.boot_scraper(m, w, u + (1.0 if not h["last"] else -1.0), .2)

    # lines round the front: the stone base, the belt between the storeys, the frieze, brackets and crown of the cornice
    line = h["line"]
    gap = [(u - .8, u + .8)]
    base = [(.05, -.03), (.05, 0), (.06, 0), (.06, .05), (0, .09)]
    for x in h["walls"]:
        for a, c in x.spans(gap if x is flat else []):
            K.sweep(m, x.part(a, c), base, "blk_granite", BASE - .07, ends=x is flat)
            K.joints(m, x, [a + (c - a) * j / max(1, round((c - a) / .9)) for j in range(1, max(1, round((c - a) / .9)))], y0=-.1, y1=BASE - .06, mat="kit_mortar")
    gap = [(u - .78, u + .78)] if head > FLOOR2 - .2 else []
    for x in h["walls"]:
        for a, c in x.spans(gap if x is flat else []):
            K.sweep(m, x.part(a, c), K.brick_eave_profile(3, .07, .025), brick, FLOOR2 - .16, ends=x is flat and bool(gap))
    y = EAVE - .47
    K.corbel_table(m, line, y - .05, brick, h=.21, d=.045, pitch=.24, steps=2, effort=1)
    K.sweep(m, line, K.stack(K.step(.02), K.step(0, .04), K.ovolo(.04, .03), K.step(-.05)), st, y + .02, out=.05, ends=(False, h["last"]))
    K.brackets(m, line, y + .2, st, pitch=.78, h=.34, d=.27, width=.1, out=.05, pairs=True, effort=1)
    K.sweep(m, line, K.stack(K.step(.02), K.step(0, .03), K.cyma(.12, .07), K.step(0, .03), K.step(-.09)), st, EAVE - .19, out=.335, ends=(False, h["last"]))
    for p, c, q in (h["bay"][0][1:4], h["bay"][0][2:5]):      # brick piers on the corners of the bay
        K.corner_board(m, (p, c, q), BASE + .05, y - .26, width=.19, d=.03, mat=brick)

    if b.ref in ("way/1189253163", "way/1189253165"):        # one leader pipe between two houses, from the cornice's own gutter
        q = flat.out(.0)
        K.downspout(m, q, flat.L - .12, EAVE - .62, foot=BASE + .0, over=[(FLOOR2 - .18, FLOOR2 + .07, .08)], mat="kit_lead", size=(.085, .07), effort=2)

    # slates, hips and flashings
    fire = h["fire"]
    f, rr = h["slopes"]
    for w2 in (f, rr):
        if w2 is rr and h["ell"]:
            continue
        slates(m, w2, h, look, w2 is f)
    (front_, out, q1, q2, y0, y1) = h["bay"]
    P = lambda p, yy: (p[0], p[1], yy)
    for p, q in ((out[2], q1), (out[3], q2)):
        K.ridge_cap(m, P(p, y0), P(q, y1), "kit_lead", width=.1, slope=(.5, .5), effort=1)
    K.ridge_cap(m, P(q1, y1 + .01), P(q2, y1 + .01), "kit_lead", width=.12, slope=(.4, 2.4), effort=1)
    K.coping(m, h["slopes"][0].out(-RUN), RIDGE - .02, width=.3, over=.06, h=.09, mat="kit_lead", every=0, effort=1)
    for du in h["dorm"]:
        K.dormer(m, h["dw"].out(.012), du, EAVE + .745, width=1.11, h=1.35, back=.95, roof=look["dormer"], rise=.32, mat=paint, body=False, lights=(2, 1), effort=2)
    for q, prof in fire:
        t = [prof[2], prof[3], prof[4], prof[5]]
        K.gable_coping(m, q, t, width=.26, h=.08, over=.03, mat=st, o=.17, kneelers=False, effort=1)
        q.box(m, brick, 0.0, .3, EAVE - .1, EAVE + .5, .17, .2, "flr")
    for c, eu in v.__dict__.get("stacks", ()):
        K.chimney_cap(m, c, eu, .5, .23, RIDGE + 1.35, mat=brick, cap=st, pots=2, effort=2)

    terrace_back(mesh, b, ctx, v, h, faces)


def slates(m, w, h, look, front):
    """Courses of slate on the front or the back slope, laid round the dormers, with a band of darker ones on some houses."""
    D = [(u - .56, u + .56) for u in h["dorm"]] if front else []
    n = 11
    dy, back = (RIDGE - EAVE) / n, RUN / n
    for k in range(n):
        y0 = EAVE + dy * k
        mat = "apt_slate_band" if look["band"] and k in (3, 4, 7, 8) else "slate"
        gaps = [g for g in D if y0 + dy > EAVE + .75 and y0 < EAVE + 2.3]
        if front and y0 < EAVE + .5:                        # the bay's roof covers these
            a, c = (sum((p[i] - w.a[i]) * w.eu[i] for i in (0, 1)) for p in (h["bay"][0][1], h["bay"][0][4]))
            gaps = [(a + .1, c - .1)]
        q = w.out(-back * k)
        for a, c in q.spans(gaps):
            K.slate_rows(m, q.part(a, c), y0, y0 + dy, back, mat, course=dy * 1.2, effort=2 if front else 0, slates=.24 if front else 0.0, butt=.016)


def terrace_back(mesh, b, ctx, v, h, faces):
    """The yard side: a plain door up its steps with a lamp, a meter, pipes down from the gutter, a vent or two."""
    m, far, st = mesh.close, mesh.detail, "trim_stone"
    i = list(TERRACE).index(b.ref)
    for w, du in h["rear"]:
        if w.L < 1.5:
            continue
        gaps = []
        if du:
            K.steps(mesh, w, du - .7, du + .7, BASE, 3, landing=.8, mat="trim_concrete", effort=0)
            K.nosings(m, w, du - .7, du + .7, [(.8, BASE), (1.1, BASE * 2 / 3), (1.4, BASE / 3)], "trim_concrete")
            r = K.door(m, w, du, BASE, width=.86, style="half9", mat=("kit_green", "kit_grey", "kit_black", "kit_door_blue")[i], frame_mat="kit_white", handle="knob", metal="kit_steel", far=far)
            w.box(m, st, r.u0 - .1, r.u1 + .1, r.y1, r.y1 + .15, 0, .05, "flrb")
            K.wall_pack(m, w, du, r.y1 + .45, "kit_black")
            K.glow(ctx, w, K.Rect(du - .11, du + .11, r.y1 + .36, r.y1 + .46), o=.16, on=16.2, off=30.0)
            K.pipe_rail(m, w, [(du - .66, BASE, .05), (du - .66, BASE, .8), (du - .66, BASE / 3, 1.38)], h=.95, rails=2, mat="kit_iron", every=.8)
            K.electric_meter(m, w, du - .95, BASE + 1.1, rise=1.0)
            K.junction_box(m, w, du - .95, BASE + 2.36, mat="kit_grey", effort=1)
            K.hose_bib(m, w, du + .85, .75)
            gaps = [(du - .72, du + .72)]
        for a, c in w.spans(gaps):
            K.sweep(m, w.part(a, c), [(.03, 0), (.03, .05), (0, .08)], "blk_granite", BASE - .04)
        if w.L > 4:
            top = EAVE - .32
            u = .28 if i % 2 else w.L - .28
            K.downspout(m, w, u, top, foot=.12, hopper=i != 1, mat="kit_lead", effort=2)
            K.dryer_vent(m, w, w.L * (.33 if i % 2 else .6), FLOOR2 + .35, "kit_grey")
            K.vent_hood(m, w, w.L * .335, BASE + 2.2, mat="kit_steel") if i in (0, 3) else None
        K.sweep(m, w, K.brick_eave_profile(3, .07, .03), h["brick"], EAVE - .56, ends=False)
    if not h["ell"]:
        K.gutter(m, h["slopes"][1].out(.22), EAVE - .1, "kit_lead", size=.13, kind="half")


# ---- 722 and 726 Commonwealth Avenue ----------------------------------------------------------------

def dorm(mesh, b, ctx, v):
    """The five-storey dormitory round its court: a stone doorway in each wing, a way in from the court, sash in every wall
    a player can stand before, stone courses in blocks, and a service side on the street behind."""
    m, far, st, rl = mesh.close, mesh.detail, "trim_stone", K.roofline(v)
    faces = [f for f in K.painted(mesh, ctx) if f.y0 < 0]
    mid = lambda f: f.w.at(f.w.L / 2)
    rear = max((f for f in faces if f.w.n[1] < -.9), key=lambda f: f.w.L)
    inner = [f for f in faces if f is not rear and 108 < mid(f)[0] < 119.8 and f.w.L > 9]        # the three walls of the court
    end = next(f for f in inner if f.w.n[1] > .9)
    front = [f for f in faces if f.w.n[1] > .3 and mid(f)[1] > -45]
    flat = sorted((f for f in front if f.w.L > 5), key=lambda f: -mid(f)[0])    # the east wing's, the west wing's
    wells = [f for f in faces if mid(f)[1] < -38.5 and (mid(f)[0] < 98 or mid(f)[0] > 127.5)]      # the two light wells to the neighbours: walled in all round
    best = {id(f) for f in [rear] + front + inner + [f for f in faces if abs(f.w.L - 1.7) < .3 and 110 < mid(f)[0] < 120.5]}
    ys = rear.ys
    K.clear_windows(mesh, ctx, faces)

    # what makes way: a window in each wing for its door, one in the court, four at the back
    gaps = {}
    base = lambda mat, pts: mat == "blk_granite" and max(q[1] for q in pts) < .5
    doors = [(flat[0], flat[0].storeys[0].windows[-1], "722"), (flat[1], flat[1].storeys[0].windows[0], "726")]
    s0, k0 = rear.storeys[0], end.storeys[0]
    out = {i: s0.windows[i] for i in (3, 5, 7, 9)}
    court = k0.windows[1]
    old = {id(f.w): f.w for f in (flat[0], flat[1], rear, end)}
    for w in old.values():
        def there(mat, pts, w=w):
            u0, u1, y0, y1, o0, o1 = K.on(w, pts)
            return base(mat, pts) and -.12 < u0 and u1 < w.L + .12 and -.01 < o0 and o1 < .12
        K.take(mesh, ctx, there, "detail")
    for f, r, number in doors:
        f.storeys[0].windows.remove(r)
        gaps[id(f)] = [dorm_door(mesh, b, ctx, v, f, r, number, 1 if number == "722" else -1)]
    blanked(mesh, ctx, end, k0, court)
    k0.windows.remove(court)
    gaps[id(end)] = [court_door(mesh, ctx, v, end, court.u)]
    gaps[id(rear)] = []
    for i, r in out.items():
        blanked(mesh, ctx, rear, s0, r)
        s0.windows.remove(r)
        if i in (5, 7):
            grille(m, far, rear.w, K.Rect(r.u - .45, r.u + .45, 1.75, 2.35))
        else:
            q = service_door(mesh, ctx, rear, r.u, 1.0, style="vision" if i == 3 else "flush", mat="kit_grey" if i == 3 else "kit_green")
            gaps[id(rear)].append((q.u0 - .02, q.u1 + .02))

    # windows
    for f in faces:
        good = id(f) in best
        for s in f.storeys:
            low = s.k == 0
            for r in s.windows:
                e = 0 if f in wells else (2, 2, 1, 1, 1)[s.k]
                kw = dict(sill_h=.2 if low else .13, sill_d=.1, head_h=.26 if low else .2, head_d=.085, effort=e, far=far if good and s.k < 2 else None)
                if low:
                    K.window(m, f.w, r, "casement", mat="kit_white", head_kind="key" if good else "flat", **kw)
                    y = r.y1 - .56                          # the transom bar over the three leaves
                    f.w.box(m, "kit_white", r.u0, r.u1, y - .03, y + .03, 0, .034, "ftb")
                else:
                    K.window(m, f.w, r, "hung", mat="kit_white", lights=(2, 1), head_kind=("key", "splayed", "flat", "flat")[s.k - 1] if good else "flat", **kw)

    # the stone base, the course over the ground storey, the cornice: moulded, in blocks
    outer = [f for f in faces if f not in wells]
    parts = [f.w.part(a, c) for f in outer for a, c in f.w.spans(gaps.get(id(f), []))]
    foot = [(.07, -.2), (.07, .3), (.1, .32), (.1, .385), (0, .425)]
    for line, closed in K.runs(parts):
        K.moulding(m, line, foot, 0.0, "blk_granite", every=1.25, ends=not closed, closed=closed, effort=1)
    for f in faces:
        if id(f.w) in old:
            for a, c in f.w.spans(gaps[id(f)]):
                f.w.box(far, "blk_granite", a, c, -.2, .38, 0, .06, "ft")
    for line, closed in K.runs(outer):
        K.moulding(m, line, K.stack(K.step(.085), K.step(0, .05), K.ovolo(.04, .03), K.step(0, .1), K.step(-.115, .035)), ys[1] - .105, st, every=1.25, ends=False, closed=closed)
        K.sweep(m, line, K.stack(K.step(.03), K.step(0, .05), K.ogee(.14, .2, 1), K.step(-.23)), rl["trim"], rl["soffit"] - .19, ends=False, closed=closed)
        K.sweep(m, line, K.stack(K.step(.02), K.step(0, .05), K.cyma(.2, .12, 1), K.step(0, .05), K.step(-.14)), rl["trim"], rl["top"] - .3, out=rl["lip"], ends=False, closed=closed)
        for w in K.bow(line + line[:1] if closed else line):
            n = max(1, round(w.L / 1.25))
            K.joints(m, w.out(rl["lip"]), [w.L * i / n for i in range(1, n)], y0=rl["soffit"], y1=rl["top"] - .3, mat="kit_mortar", width=.01, o=.003)

    # panels in the brickwork of the bays, floor by floor
    for f in front:
        if f.w.L < 3:
            for s in f.storeys[1:]:
                for r in s.windows:
                    q = K.Rect(r.opening.u0, r.opening.u1, s.y0 + .2, r.opening.y0 - .17)
                    if q.h > .25:
                        K.trim(m, f.w, K.around(q, "ring"), [(0, 0), (0, .03), (.05, .04), (.07, .04), (.07, 0)], s.brick(), closed=True)

    court_ground(mesh, ctx, end, court.u, [f for f in inner if f is not end], rl)
    # the back
    w, p = rear.w, rear.w.L / 13
    cross = [(ys[1] - .11, ys[1] + .15, .13)]
    for u in (.35, 4 * p, 8 * p, w.L - .35):
        K.downspout(m, w, u, rl["soffit"] - .25, foot=.42, over=cross, hopper=True, mat="kit_lead", effort=1)
        K.downspout(far, w.out(-.012), u, rl["soffit"] - .25, foot=.42, mat="kit_lead", effort=0)
    meters(m, w, 6 * p - .68, 4)
    K.gas_meter(m, w, 10 * p + .05, .0)
    K.hose_bib(m, w, 2 * p, .75)
    K.sprinkler_connection(m, w, 11 * p, .8)
    K.alarm_bell(m, w, 11 * p, 2.7)
    K.camera(m, w, 3 * p, 3.6, to=1)
    K.camera(m, w, 9 * p, 3.6, to=1)
    K.conduit(m, w, [(5 * p, .9), (5 * p, 4.17), (7 * p, 4.17)], box_at_end=True, effort=1)
    for s in rear.storeys[1:4]:
        for a, c in s.piers(.3):
            if K.rng(b, f"vent{s.k}{a:.1f}{w.L:.1f}").random() < .22:
                K.dryer_vent(m, w, (a + c) / 2, s.y0 + .55, "kit_steel")


def dorm_door(mesh, b, ctx, v, f, r, number, side):
    """A wing's doorway, in place of one ground window: a glazed pair a step up, set back in a flat stone frame, its number on the
    frieze, a stone hood on two consoles, lanterns and the entry panel. Returns the span the base course leaves open."""
    m, far, st, w, u = mesh.close, mesh.detail, "trim_stone", f.w, r.u
    H, y0, y1, ew = .86, .15, 2.92, 1.12
    blanked(mesh, ctx, f, f.storeys[0], r)
    hole = K.Rect(u - H, u + H, y0, y1)
    K.cut(mesh, ctx, w, [hole])
    for a, c, d, e, s in ((u - ew, u - H, -.2, y1, "flr"), (u + H, u + ew, -.2, y1, "flr"), (u - ew, u + ew, y1, 3.5, "flrb")):
        w.box(mesh, st, a, c, d, e, 0, .05, s)
    back, _ = K.recess(mesh, w, hole, .24, reveal=st, back=None, floor="blk_granite")
    room(mesh, f.storeys[0].mat, back, u - H, u + H, y0, y1)
    K.door_bank(m, back, u, "2", y0, width=.8, height=2.13, transom=.53, mat="kit_bronze", handle="pull")
    see_in(mesh, ctx, back, K.Rect(u - .8, u + .8, y0 + .02, y0 + 2.72), "kit_bronze", [(u, .1), (u - .76, .05), (u + .76, .05)], [y0 + .12, y0 + 2.13], light=(15.6, 24.4),
           lobby=True)
    face = w.out(.05)
    for s in (-1, 1):                                       # moulded edge of the opening, plinth blocks
        x = u + s * (H + .02)
        face.box(m, st, min(x, x + s * .07), max(x, x + s * .07), .5, y1 + .02, 0, .025, "flr")
        x = u + s * (H + ew) / 2
        face.box(m, "blk_granite", x - .145, x + .145, -.2, .48, 0, .05, "flrt")
        K.console(m, face, u + s * (ew - .1), 3.4, st, h=.36, d=.22, width=.15, effort=2)
        lamp(m, ctx, w, u + s * (ew + .17), 2.25, "kit_black", h=.38, o=.16)
    face.box(m, st, u - H - .09, u + H + .09, y1 + .02, y1 + .09, 0, .025, "ftblr")
    K.numerals(m, face, u, 3.24, number, h=.16, mat="kit_bronze", o=.01, effort=2)
    w.box(mesh, st, u - ew - .06, u + ew + .06, 3.42, 3.6, 0, .33, "flrbt")
    line = w.out(0).returns(u - ew - .06, u + ew + .06, .33)
    K.sweep(m, line, K.stack(K.step(.02), K.step(0, .04), K.cyma(.08, .05), K.step(0, .03), K.step(-.07, .025)), st, 3.43, ends=False)
    K.flashing(m, w.part(u - ew, u + ew).out(.05), 3.6, h=.12, effort=1)
    K.downlight(m, w, u, .19, 3.42, ctx=ctx)
    K.intercom(m, face, u + side * (H + .178), 1.42, mat="kit_alum")
    K.steps(mesh, w, u - ew, u + ew, y0, 1, landing=1.15, effort=0)
    K.nosings(m, w, u - ew, u + ew, [(1.15, y0)])
    e = {"a": w.a, "b": w.b, "L": w.L, "n": w.n, "mid": w.at(w.L / 2)}
    G.door_note(v, e, w.at(u), .8, y0, y0 + 2.13, "lobby")
    return (u - ew, u + ew)


def court_door(mesh, ctx, v, f, u):
    """The plain half-glazed door from the court, at the head of its path."""
    m, far, st, w = mesh.close, mesh.detail, "trim_stone", f.w
    face = w.out(.012)
    q = K.door(m, face, u, .04, width=.95, style="half9", mat="kit_green", frame_mat="kit_white", transom=.42, handle="lever", metal="kit_brass", kick=True, closed_by=True, far=far)
    K.head(m, w, K.opening(q.u0 + .06, q.u1 - .06, .1, q.y1 - .02), "key", st, .26, .07, effort=2, far=far)
    tiles(ctx, face, K.Rect(u - .4, u + .4, q.y1 - .44, q.y1 - .08), .05, 16.2, 28.0, "lit_warm")
    for s in (-1, 1):
        lamp(m, ctx, w, u + s * .85, 2.2, "kit_black", h=.36, o=.16)
    K.bell_push(m, w, q.u1 + .2, 1.2)
    return (q.u0 - .02, q.u1 + .02)


def court_ground(mesh, ctx, end, u, sides, rl):
    """The court: a scored concrete path between brick edges from the street to the door, a gully in it, lanterns and pipes on the walls."""
    m, w = mesh.close, K.Wall(end.w.a, end.w.b, tops=True)
    long = 17.6
    w.box(mesh, "apt_path", u - .9, u + .9, -.1, .04, 0, long, "flrt")
    top = lambda mat, a, c, o0, o1, y: w.face(m, mat, [(a, y, o1), (c, y, o1), (c, y, o0), (a, y, o0)])
    for s in (-1, 1):
        x = u + s * .84
        top("apt_path_edge", x - .06, x + .06, 0, long, .046)
        for i in range(1, round(long / .6)):
            top("kit_mortar", x - .06, x + .06, i * .6 - .005, i * .6 + .005, .049)
    for i in range(1, round(long / .9)):
        if i != 10:
            top("kit_dark", u - .78, u + .78, i * .9 - .006, i * .9 + .006, .045)
    top("kit_steel", u - .2, u + .2, 8.8, 9.2, .048)                              # the gully's grate
    for i in range(6):
        top("kit_dark", u - .16, u + .16, 8.835 + i * .06, 8.865 + i * .06, .051)
    for f in sides:
        for a, c in f.storeys[0].piers(.1)[1:5:2]:
            lamp(m, ctx, f.w, (a + c) / 2, 2.35, "kit_black", h=.38, o=.18)
    for x in (.3, end.w.L - .3):
        K.downspout(m, end.w, x, rl["soffit"] - .25, foot=.42, over=[(end.ys[1] - .11, end.ys[1] + .15, .13)], hopper=True, mat="kit_lead", effort=1)
        K.downspout(mesh.detail, end.w.out(-.012), x, rl["soffit"] - .25, foot=.42, mat="kit_lead", effort=0)
