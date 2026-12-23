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

PLAIN = {"apt_slate_band": (92, 84, 88), "apt_path": (176, 170, 158), "apt_path_edge": (150, 92, 72)}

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
TERRACE = {}
COURT = "way/1189253160"
BUILDINGS = {*BEACON, *SHOPS, *TERRACE, COURT}


def finish(mesh, b, ctx, vols, top):
    v = vols[0]
    if b.ref in BEACON:
        beacon(mesh, b, ctx, v)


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


def lamp(m, ctx, w, u, y, mat="kit_black", h=.42, o=.2, square=False):
    K.lantern(m, w, u, y, mat, h=h, o=o, square=square)
    K.glow(ctx, w, K.Rect(u - .05, u + .05, y - .1, y + .1), o=o + .1)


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
    w, bows, ys, roof = front.w, sorted(v.ord["bows"], key=lambda q: q["u0"]), front.ys, K.roofline(v)
    facets = [f for f in faces if f.y0 > 1 and any(math.dist(g.a, f.w.a) < .05 or math.dist(g.b, f.w.b) < .05 for q in bows for g in q["facets"])]
    alleys = [f for f in faces if f is not front and f not in facets and f.ahead > 1.4]

    nb = max(1, round(w.L / 3.4))
    p, ent = w.L / nb, nb // 2                            # a shop bay; the bay of the lobby door
    runs = [(0, ent), (ent + 1, nb)]
    entrance(mesh, b, ctx, v, w, (ent + .5) * p, p, ys)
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
        K.gooseneck(m, w.out(.3), u, y - .28, reach=.42, drop=.12, mat=look["metal"], shade=.15, effort=2)
        K.glow(ctx, w.out(.3), K.Rect(u - .12, u + .12, y - .5, y - .44), o=.42, on=15.6, off=24.5)

    # the windows of the flat wall and of the bows
    for f in [front] + facets:
        for s in f.storeys[1:] if f is front else f.storeys:
            k = min(range(len(ys)), key=lambda i: abs(ys[i] - s.y0))
            e = (2, 2, 1, 1, 0)[k - 1]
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
    K.sweep(far, w, K.stack(K.step(0, .02), K.step(.1), K.step(0, .05), K.ogee(.13, .16, 1), K.step(-.26)), c, soffit - .2, ends=False)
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
             head_mat=s.brick() if kind == "soldier" else "trim_stone", head_kind=kind, head_h=.24, head_d=.05, effort=e, far=far)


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
                    K.panel(m, f, h, mat, raise_=.03, edge=.05, effort=2 if k < 3 else 0)
            else:
                K.panel(m, f, q, mat, raise_=.03, edge=.05, effort=2 if k < 3 else 0)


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
        K.door(m, w, d, 0.0, width=.91, style="entrance", mat=metal, frame_mat=metal, transom=.74, handle="pull", metal="kit_steel", kick=True, closed_by=True, far=far)
        tiles(ctx, w, K.Rect(d - .35, d + .35, .3, 1.98), .05, 15.2, 22.0)
        tiles(ctx, w, K.Rect(d - .43, d + .43, 2.22, 2.9), .05, 15.2, 22.0)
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


def entrance(mesh, b, ctx, v, w, u, p, ys):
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
    back, q = K.recess(mesh, w, hole, .3, reveal=st, back="glass_dark", floor="blk_granite")
    K.door_bank(m, back, u, "2", 0.0, width=.8, height=2.13, transom=.6, mat=metal, handle="pull", far=far)
    for s in (-1, 1):
        tiles(ctx, back, K.Rect(u + s * .4 - .3, u + s * .4 + .3, .28, 2.0), .06)
    tiles(ctx, back, K.Rect(u - .78, u + .78, 2.24, 2.76), .06)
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
    # on the stone beside it: a lantern each side, the entry panel, a blank plate, the fire connection
    x = (H + .4 + p / 2) / 2
    for s in (-1, 1):
        lamp(m, ctx, face, u + s * x, 2.3, metal, square=v.ord["hood"] == "metal")
        face.box(m, "blk_granite", u + s * x - (p / 2 - H - .4) / 2 + .0, u + s * x + (p / 2 - H - .4) / 2, -.2, .42, 0, .035, "ftlr")
    K.intercom(m, face, u + x, 1.38, mat="kit_alum" if metal != "kit_bronze" else "kit_brass")
    K.number_plate(m, face, u - x, 1.62, "", h=.12)
    K.sprinkler_connection(m, face, u - x, .78)
    K.ashlar(m, face, a, u - H - .36, .42, 4.18, course=.47, block=3.0, effort=1)
    K.ashlar(m, face, u + H + .36, c, .42, 4.18, course=.47, block=3.0, effort=1)


# ---- service walls ----------------------------------------------------------------------------------

def blanked(mesh, ctx, f, s, r):
    """Bricks up a painted window for a door or a louvre, and puts its light out."""
    K.clear_lit(ctx, f.w, r.painted.grow(.05))
    s.blank(mesh, r)


def service_door(mesh, ctx, f, u, wide=.95, leaves=1, y=0.0, style="flush", mat="kit_grey", height=2.13):
    """A steel door on a back wall with its lamp and the bell beside it."""
    m, w = mesh.close, f.w
    r = K.door(m, w, u, y, width=wide, height=height, leaves=leaves, style=style, mat=mat, frame_mat=mat, handle="lever", metal="kit_steel", kick=True, closed_by=True, far=mesh.detail)
    w.box(m, "trim_stone", r.u0 - .1, r.u1 + .1, r.y1, r.y1 + .16, 0, .05, "flrb")
    K.wall_pack(m, w, u, r.y1 + .52)
    K.glow(ctx, w, K.Rect(u - .12, u + .12, r.y1 + .42, r.y1 + .52), o=.16, on=16.0, off=31.0)
    K.bell_push(m, w, r.u1 + .22, 1.25, "kit_steel")
    return r


def meters(m, w, u, n=3, y=1.45, top=3.0):
    """A row of electric meters on one trough, fed by a pipe from above."""
    for i in range(n):
        K.electric_meter(m, w, u + i * .34, y, rise=.0 if i else .55, effort=2 if i == 0 else 1)
    K.cabinet(m, w, u - .16, u + (n - 1) * .34 + .16, y - .62, y - .36, d=.12, mat="kit_grey", effort=1)
    K.conduit(m, w, [(u, y + .5), (u, top)], effort=2)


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
    gaps, spots = [], list(s0.windows)
    for i, what in use.items():
        r = spots[i]
        blanked(mesh, ctx, f, s0, r)
        s0.windows.remove(r)
        if what == "louvre":
            K.louvre(m, w, K.Rect(r.u - .6, r.u + .6, 1.7, 2.75), "kit_steel", pitch=.09, effort=1)
            K.louvre(far, w.out(-.01), K.Rect(r.u - .6, r.u + .6, 1.7, 2.75), "kit_steel", effort=0)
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
                K.window(m, w, r, "hung", mat="kit_white", lights=(2, 1), sill_d=.09, head_h=.2, head_d=.05, effort=1 if s.k < 3 else 0, far=far if s.k < 3 else None)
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
    free = [q for q in s0.piers(.14) if q[1] - q[0] > .75 and not any(a - .5 < (q[0] + q[1]) / 2 < c + .5 for a, c in gaps)]
    if free:
        q = free[len(free) // 2]
        meters(m, w, (q[0] + q[1]) / 2 - .34, 3 if big else 2)
    if len(free) > 2:
        q = free[-1] if back else free[1]
        K.gas_meter(m, w, (q[0] + q[1]) / 2)
        K.hose_bib(m, w, free[0][0] + .3, .72)
        q = free[-2]
        K.conduit(m, w, [(q[0] + .2, .9), (q[0] + .2, 3.7), (min(L - .6, q[0] + 4.2), 3.7)], box_at_end=True, effort=1)
        K.camera(m, w, free[0][0] + .2, 3.5, to=1)
    for s in f.storeys[1:3]:
        for a, c in s.piers(.3)[1::3]:
            if K.rng(b, f"vent{s.k}{a:.1f}").random() < .45:
                K.vent_hood(m, w, (a + c) / 2, s.y0 + .5, mat="kit_steel", effort=1)
