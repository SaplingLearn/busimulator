"""Sofas, beds, rugs, curtains and blinds."""
import math

from ._draw import MATERIALS, family, part, rng, shade


def settee(P, fabric, wood, seats=2, seat=.58):
    """A deep upholstered seat with rolled arms; seats = 1 is the club armchair."""
    w = seats * seat + .36
    P.solid(-w / 2, w / 2, 0, .82, -.42, .42)
    for i in range(seats):
        P.seat(seat * (i - (seats - 1) / 2), .46, .08)
    P.feet(wood, -w / 2 + .08, w / 2 - .08, -.34, .34, .1, .024, .016)
    P.bev(fabric, -w / 2 + .04, w / 2 - .04, .09, .32, -.38, .38, .015, "v")
    x0, x1 = -seats * seat / 2, seats * seat / 2
    for i in range(seats):
        a = x0 + seat * i
        P.cushion(fabric, a + .004, a + seat - .004, .32, .455, -.18, .405, .035, .025)
        with P.at(a + seat / 2, .44, -.235, rx=-12):
            P.bev(fabric, -seat / 2 + .006, seat / 2 - .006, 0, .41, -.075, .085, .05)
    P.bev(fabric, -w / 2 + .1, w / 2 - .1, .3, .78, -.41, -.29, .03, "t")
    for s in (-1, 1):
        x = s * (w / 2 - .10)
        P.box(fabric, x - .075, x + .075, .3, .54, -.38, .37, skip="tb")
        P.lathe(fabric, [(.07, 0), (.094, .016), (.094, .765), (.07, .78)], x, .56, -.385, axis="z", n=10, caps="1")
        if P.near:                                      # piping round the front of the arm
            P.lathe(shade(fabric, .7), [(.05, .0), (.052, .003), (.0, .004)], x, .56, .395, axis="z", n=10)
            P.lathe(shade(fabric, .75), [(.093, .752), (.101, .757), (.101, .772), (.07, .781)], x, .56, -.385, axis="z", n=10)


@part("sofa_2", "sofas", tint=("fabric",), seats=2)
@part("sofa_3", "sofas", tint=("fabric",), seats=3)
def sofa(P, fabric="cloth", wood="walnut", seats=2):
    """Sofa with rolled arms and loose cushions."""
    settee(P, fabric, wood, seats)


@part("sofa_modern", "sofas", tint=("fabric", "pillow"))
def sofa_modern(P, fabric="pale", pillow="teal", metal="black", w=2.1):
    """Low square sofa on a steel frame, with two pillows."""
    P.solid(-w / 2, w / 2, 0, .74, -.44, .44)
    for i in range(3):
        P.seat((i - 1) * .62, .43, .1)
    for s in (-1, 1):
        for z in (-.38, .38):
            P.box(metal, s * (w / 2 - .08) - .012, s * (w / 2 - .08) + .012, 0, .14, z - .012, z + .012)
    P.box(metal, -w / 2 + .06, w / 2 - .06, .135, .155, -.4, .4)
    P.bev(fabric, -w / 2, w / 2, .155, .29, -.44, .44, .012)
    for s in (-1, 1):
        P.bev(fabric, *sorted((s * w / 2, s * (w / 2 - .13))), .29, .59, -.44, .44, .02, "tv")
    P.bev(fabric, -w / 2 + .13, w / 2 - .13, .29, .66, -.44, -.30, .02, "tv")
    n, a = 3, w / 2 - .135
    for i in range(n):
        x0, x1 = -a + 2 * a * i / n, -a + 2 * a * (i + 1) / n
        P.cushion(fabric, x0 + .004, x1 - .004, .29, .43, -.16, .445, .025, .015)
        with P.at((x0 + x1) / 2, .425, -.22, rx=-12):
            P.bev(fabric, -a / n + .008, a / n - .008, 0, .36, -.07, .07, .035)
    for s, t in ((-1, 14), (1, -20)):
        with P.at(s * .66, .445, .06, ry=t, rx=-22):
            pillow_(P, pillow)


def pillow_(P, c, w=.42, h=.40, t=.07):
    """A square pillow standing on its edge, fat in the middle and thin at the corners."""
    if not P.near:
        return P.box(c, -w / 2, w / 2, 0, h, -t * .6, t * .6)
    n = 4
    f = lambda u: (1 - abs(2 * u - 1) ** 2.4)
    for s in (1, -1):
        rows = [[(s * w * (j / n - .5) * (1 - .06 * f(i / n)), h * i / n * 1.0, s * t * math.sqrt(max(0, f(i / n) * f(j / n)))) for j in range(n + 1)] for i in range(n + 1)]
        P.sheet(c, rows)


@part("pillow", "sofas", mount="top", tint=("fabric",))
def pillow(P, fabric="mustard"):
    """A loose cushion for a sofa or a window seat."""
    pillow_(P, fabric)


# ---- beds --------------------------------------------------------------------------------------

def _bedding(P, w, l, y, sheet, cover, key, pillows=1, turn=.42):
    """Mattress, sheet, pillows, a cover with a fold and folds hanging down the sides. Head at -z."""
    z0, z1 = -l / 2, l / 2
    P.bev(sheet, -w / 2, w / 2, y, y + .2, z0, z1, .025, "tvb")
    n = 10 if P.near else 2
    top, h0 = y + .215, z0 + turn + .12
    R = rng("bed", key)
    # the cover: over the side, along the top, over the other side; an uneven hem
    foot = z1 + .025
    end = [(-w / 2 - .02, y), (w / 2 + .02, y), (w / 2 + .012, top - .03), (w / 2 - .03, top), (-w / 2 + .03, top), (-w / 2 - .012, top - .03)]
    if P.near:
        xs = [(-w / 2 - .02, None), (-w / 2 - .012, top - .03), (-w / 2 + .03, top), (0, top + .012), (w / 2 - .03, top), (w / 2 + .012, top - .03), (w / 2 + .02, None)]
        rows = []
        for i in range(n + 1):
            z, d = foot - (foot - h0) * i / n, .02 * (i % 2)
            rows.append([(x + math.copysign(d, x), y - d, z) if yy is None else (x, yy + (R.uniform(-.004, .006) if abs(x) < w / 2 - .02 and 0 < i < n else 0), z) for x, yy in xs])
        P.sheet(cover, rows)
        P.poly(cover, [(x, yy, foot) for x, yy in end[:3] + [end[3], (0, top + .012), end[4]] + end[5:]])
    else:
        P.box(cover, -w / 2 - .02, w / 2 + .02, y, top, h0, foot, skip="kb")
    P.box(shade(sheet, .97), -w / 2 - .016, w / 2 + .016, top - .10, top + .022, h0 - .16, h0 + .03, skip="b")   # the turned-back sheet
    pw = min(.68, w / pillows - .06)
    for i in range(pillows):
        x = (i - (pillows - 1) / 2) * w / pillows
        with P.at(x, y + .225, z0 + .24, rx=-78):
            with P.at(0, -.2, 0):
                pillow_(P, sheet, pw, .42, .075)


@part("bed_twin", "beds", tint=("cover", "wood"), w=.97, pillows=1)
@part("bed_queen", "beds", tint=("cover", "wood"), w=1.53, pillows=2)
def bed(P, cover="slate_blue", wood="walnut", sheet="white", w=1.53, pillows=2, l=2.03):
    """Bed with a panelled headboard, made up."""
    P.solid(-w / 2 - .04, w / 2 + .04, 0, .6, -l / 2 - .05, l / 2 + .05)
    z0, z1 = -l / 2, l / 2
    for s in (-1, 1):
        P.bev(wood, s * (w / 2 + .01) - .03, s * (w / 2 + .01) + .03, 0, 1.12, z0 - .07, z0 - .01, .008, "tv")
        P.bev(wood, s * (w / 2 + .01) - .03, s * (w / 2 + .01) + .03, 0, .50, z1 + .03, z1 + .09, .008, "tv")
        P.box(wood, s * (w / 2 + .012) - .012, s * (w / 2 + .012) + .012, .18, .32, z0, z1 + .03)
    P.box(wood, -w / 2, w / 2, .3, 1.06, z0 - .055, z0 - .025, skip="lr")
    P.bev(wood, -w / 2 - .06, w / 2 + .06, 1.06, 1.10, z0 - .075, z0 - .005, .01, "tb")
    n = max(2, round(w / .5))
    for i in range(n):
        a, b = -w / 2 + .03 + (w - .06) * i / n, -w / 2 + .03 + (w - .06) * (i + 1) / n
        with P.at(0, 0, z0 - .025):
            P.panel(wood, a, b, .5, 1.05, .008, .06)
    P.box(wood, -w / 2, w / 2, .2, .45, z1 + .045, z1 + .075, skip="lr")
    _bedding(P, w, l, .32, sheet, cover, w, pillows)


@part("bed_dorm", "beds", tint=("cover", "wood"))
def bed_dorm(P, cover="red", wood="oak_light", sheet="white", w=.94, l=2.05):
    """Residence-hall bed: slatted ends, extra-long mattress, set high with drawers below."""
    P.solid(-w / 2 - .03, w / 2 + .03, 0, .85, -l / 2 - .05, l / 2 + .05)
    y = .62
    for z in (-l / 2 - .03, l / 2 + .03):
        for s in (-1, 1):
            P.bev(wood, s * w / 2 - .028, s * w / 2 + .028, 0, .98, z - .02, z + .02, .006, "tv")
        for yy in (.12, .55, .92):
            P.box(wood, -w / 2, w / 2, yy, yy + .06, z - .012, z + .012, skip="lr")
        for i in range(4):
            x = -w / 2 + w * (i + 1) / 5
            P.box(wood, x - .02, x + .02, .61, .92, z - .008, z + .008, skip="tb")
    for s in (-1, 1):
        P.box("charcoal", s * w / 2 - .015, s * w / 2 + .015, y - .06, y, -l / 2, l / 2)
    for i in range(2):                                    # two drawer units under it
        z0 = -.86 + .88 * i
        P.box(wood, -w / 2 + .06, w / 2 - .03, .02, .5, z0, z0 + .8)
        with P.at(w / 2 - .03, 0, z0, ry=90):
            for k in range(2):
                P.panel(shade(wood, 1.05), -.79, -.01, .04 + .23 * k, .25 + .23 * k, .012, .012, .004)
                P.box("charcoal", -.46, -.34, .15 + .23 * k, .165 + .23 * k, .012, .03)
    _bedding(P, w, l, y, sheet, cover, "dorm", 1)


@part("bed_bunk", "beds", tint=("cover", "metal"))
def bed_bunk(P, cover="green", metal="charcoal", sheet="white", w=.94, l=2.0):
    """Steel bunk bed with a ladder and a guard rail."""
    P.solid(-w / 2 - .03, w / 2 + .03, 0, 1.8, -l / 2 - .05, l / 2 + .05)
    for z in (-l / 2 - .02, l / 2 + .02):
        for s in (-1, 1):
            P.tube(metal, [(s * w / 2, 0, z), (s * w / 2, 1.72, z)], .02, 6)
        for y in (.32, .75, 1.32, 1.70):
            P.tube(metal, [(-w / 2, y, z), (w / 2, y, z)], .014, 5, caps=False)
    for y in (.35, 1.32):
        for s in (-1, 1):
            P.box(metal, s * w / 2 - .012, s * w / 2 + .012, y - .05, y, -l / 2, l / 2)
        _bedding(P, w - .04, l - .04, y, sheet, cover, y, 1)
    for y in (1.62, 1.72):
        P.tube(metal, [(w / 2 + .02, y, -l / 2), (w / 2 + .02, y, l / 2 - .5)], .012, 5, caps=False)
    for z in (l / 2 - .08, l / 2 - .44):
        P.tube(metal, [(w / 2 + .05, 0, z), (w / 2 + .05, 1.72, z)], .013, 5)
    for i in range(5):
        P.tube(metal, [(w / 2 + .05, .28 + .29 * i, l / 2 - .44), (w / 2 + .05, .28 + .29 * i, l / 2 - .08)], .012, 5, caps=False)


# ---- rugs, curtains, blinds --------------------------------------------------------------------

@part("rug_border", "rugs", tint=("field", "border"), w=2.4, d=1.6)
@part("rug_large", "rugs", tint=("field", "border"), w=3.6, d=2.6)
@part("rug_runner", "rugs", tint=("field", "border"), w=.75, d=2.6)
def rug_border(P, field="burgundy", border="navy", cream="linen", w=2.4, d=1.6):
    """Woven rug: border, guard stripes, a lattice of lozenges, a medallion and fringes."""
    y = .010
    P.box(border, -w / 2, w / 2, 0, y, -d / 2, d / 2)
    r = min(w, d)

    def flat(c, x0, x1, z0, z1, h):
        P.poly(c, [(x0, h, z1), (x1, h, z1), (x1, h, z0), (x0, h, z0)])
    e = .0016
    a, b = w / 2 - r * .045, d / 2 - r * .045
    flat(cream, -a, a, -b, b, y + e)
    a, b = a - .022, b - .022
    flat(border, -a, a, -b, b, y + 2 * e)
    a, b = a - r * .085, b - r * .085
    flat(cream, -a, a, -b, b, y + 3 * e)
    a, b = a - .03, b - .03
    flat(field, -a, a, -b, b, y + 4 * e)
    if not P.near:
        return

    def loz(c, x, z, rx, rz, h):
        P.poly(c, [(x - rx, h, z), (x, h, z + rz), (x + rx, h, z), (x, h, z - rz)])
    nx, nz = max(2, round(2 * a / .3)), max(2, round(2 * b / .3))
    for i in range(nx):
        for j in range(nz):
            x, z = -a + 2 * a * (i + .5) / nx, -b + 2 * b * (j + .5) / nz
            loz(border if (i + j) % 2 else cream, x, z, a / nx * .55, b / nz * .55, y + 5 * e)
            loz(field if (i + j) % 2 else "mustard", x, z, a / nx * .26, b / nz * .26, y + 6 * e)
    if w > 1 and d > 1:
        for c, k, h in ((cream, .62, 7), (border, .55, 8), (field, .4, 9), ("mustard", .16, 10)):
            loz(c, 0, 0, a * k, b * k * .95, y + h * e)
    m, g = max(6, round((2 * a + 2 * b) / .22)), r * .045 + .022 + r * .0425     # the border's own row of figures
    for side in range(4):
        L = (w if side % 2 == 0 else d) / 2 - g * 2
        k = max(3, round(2 * L / .17))
        for i in range(k + 1):
            t = -L + 2 * L * i / k
            q = w / 2 if side % 2 else d / 2
            s = 1 if side < 2 else -1
            x, z = (t, s * (q - g)) if side % 2 == 0 else (s * (q - g), t)
            loz(cream if i % 2 else field, x, z, r * .02, r * .02, y + 3 * e)
    long_z = d >= w
    L, q = (w, d) if long_z else (d, w)
    for s in (-1, 1):
        k = int(L / .05)
        for i in range(k):
            t = -L / 2 + L * (i + .2) / k
            u = [(t, s * q / 2), (t + L * .5 / k, s * q / 2), (t + L * .5 / k, s * (q / 2 + .06)), (t, s * (q / 2 + .06))]
            p = [(a_, .004, b_) if long_z else (b_, .004, a_) for a_, b_ in u]
            if (s > 0) != long_z:
                p.reverse()
            P.poly(cream, p[::-1])


@part("rug_plain", "rugs", tint=("field", "band"), w=2.4, d=1.7)
def rug_plain(P, field="cloth", band="pale", w=2.4, d=1.7):
    """Plain modern rug with two bands."""
    P.box(field, -w / 2, w / 2, 0, .012, -d / 2, d / 2)
    for s in (-1, 1):
        for a, b in ((.36, .39), (.41, .42)):
            z0, z1 = sorted((s * d * a, s * d * b))
            P.poly(band, [(-w / 2 + .01, .0135, z1), (w / 2 - .01, .0135, z1), (w / 2 - .01, .0135, z0), (-w / 2 + .01, .0135, z0)])


@part("rug_round", "rugs", tint=("field", "band"))
def rug_round(P, field="teal", band="linen", r=1.0):
    """Round rug in rings."""
    P.lathe([shade(field, .8), field, band, field, band, field], [(r, 0), (r, .012), (r * .86, .0125), (r * .8, .013), (r * .45, .0135), (r * .4, .014), (0, .0145)], n=28)


@part("doormat", "rugs", tint=("field",))
def doormat(P, field="charcoal", w=.9, d=.6):
    """Ribbed entrance mat in a rubber rim."""
    P.box("rubber", -w / 2, w / 2, 0, .012, -d / 2, d / 2)
    n = 12 if P.near else 1
    for i in range(n):
        z0 = -d / 2 + .03 + (d - .06) * i / n
        P.box(shade(field, 1 - .12 * (i % 2)), -w / 2 + .03, w / 2 - .03, .012, .016, z0, z0 + (d - .06) / n * .8, skip="b")


def _drape(P, c, x0, x1, y0, y1, z, folds, deep=.05, tie=None, side=1):
    """A hanging curtain, folds waving in depth; tie: height at which it is drawn aside to `side`."""
    n = folds * (4 if P.near else 2)
    P.soft = .45
    ys = [y0, y1] if tie is None else [y0, tie - .35, tie - .04, tie + .04, tie + .5, tie + .8, y1]
    if not P.near and tie is not None:
        ys = [y0, tie, y1]
    rows = []
    for y in ys:
        k = 1.0
        if tie is not None:
            k = .42 if abs(y - tie) < .1 else .55 if y < tie and y > y0 else .62 if y == y0 else .7 if y < tie + .6 else .92 if y < y1 else 1.0
        row = []
        for j in range(n + 1):
            u = j / n
            x = x0 + (x1 - x0) * u
            if tie is not None:
                x = x1 - (x1 - x) * k if side > 0 else x0 + (x - x0) * k
            f = math.sin(2 * math.pi * folds * u)
            row.append((x, y, z + deep * (.35 + .65 * min(1, k + .1)) * f * (1.0 if y < y1 - .1 else .6)))
        rows.append(row)
    P.sheet(c, rows)
    P.sheet(shade(c, .8), [list(reversed(r)) for r in rows])


@part("curtain_pair", "curtains", mount="wall", tint=("fabric", "metal"), w=1.6, h=2.5)
@part("curtain_wide", "curtains", mount="wall", tint=("fabric", "metal"), w=2.6, h=2.6)
def curtain_pair(P, fabric="burgundy", metal="brass", w=1.6, h=2.5):
    """Pair of curtains drawn open on a pole with rings: w is the space from pole end to pole end."""
    y = h - .06
    P.tube(metal, [(-w / 2 - .04, y, .1), (w / 2 + .04, y, .1)], .014, 8, caps=False)
    for s in (-1, 1):
        P.ball(metal, s * (w / 2 + .065), y, .1, .028, 8)
        P.tube(metal, [(s * w * .42, y, .1), (s * w * .42, y - .01, .0)], .009, 5)
        a, b = sorted((s * w / 2, s * (w / 2 - w * .21)))
        folds = max(3, round(w * .21 / .075))
        _drape(P, fabric, a, b, .02, y - .035, .1, folds, .045)
        if P.near:
            for i in range(folds + 1):
                P.lathe(metal, [(.020, -.003), (.024, 0), (.020, .003), (.016, 0), (.020, -.003)], a + (b - a) * i / folds, y - .012, .1, "x", 8)


@part("curtain_tied", "curtains", mount="wall", tint=("fabric", "trim"), w=1.8, h=2.8)
def curtain_tied(P, fabric="forest", trim="brass", w=1.8, h=2.8):
    """Formal curtains tied back under a pleated valance."""
    n = 12
    y1 = h
    P.box("white", -w / 2 - .06, w / 2 + .06, y1 - .03, y1, 0, .17)
    v = []
    for y in (y1 - .32, y1 - .03):
        v.append([(-w / 2 - .05 + (w + .1) * j / (n * 2), y - (.05 * abs(math.sin(math.pi * j / n * 1.5)) if y < y1 - .1 else 0), .15 + (.012 if j % 2 else 0)) for j in range(n * 2 + 1)])
    P.sheet(fabric, v)
    P.sheet(shade(fabric, .75), [list(reversed(r)) for r in v])
    P.sheet(trim, [[(x, y - .02, z + .002) for x, y, z in v[0]], [(x, y + .006, z + .002) for x, y, z in v[0]]])
    for s in (-1, 1):
        P.poly(fabric, [(s * (w / 2 + .05), y1 - .33, .0 if s > 0 else .15), (s * (w / 2 + .05), y1 - .33, .15 if s > 0 else .0), (s * (w / 2 + .05), y1 - .03, .15 if s > 0 else .0), (s * (w / 2 + .05), y1 - .03, .0 if s > 0 else .15)][::-1])
        a, b = sorted((s * w / 2, s * .03))
        _drape(P, fabric, a, b, .02, y1 - .1, .08, 5, .04, tie=1.05, side=s)
        x = s * (w / 2 - .1)
        P.tube(trim, [(s * (w / 2 + .01), 1.12, .02), (s * (w / 2 - .02), 1.06, .13), (s * (w / 2 - .32), 1.04, .13), (s * (w / 2 - .36), 1.06, .03)], (.05, .012), caps=False)


@part("curtain_sheer", "curtains", mount="wall", tint=("fabric",), w=1.4, h=2.4)
def curtain_sheer(P, fabric="linen", w=1.4, h=2.4):
    """Light curtains hanging nearly closed on a plain rail."""
    P.box("white", -w / 2, w / 2, h - .03, h, .03, .07)
    for s in (-1, 1):
        a, b = sorted((s * w / 2, s * .04))
        _drape(P, fabric, a, b, .03, h - .03, .05, 7, .02)


@part("blind_venetian", "curtains", mount="wall", tint=("slat",), w=1.0, h=1.5, tilt=38)
@part("blind_wood", "curtains", mount="wall", tint=("slat",), w=1.0, h=1.5, tilt=20)
def blind_venetian(P, slat="offwhite", w=1.0, h=1.5, tilt=38):
    """Slatted blind: head rail, slats, tapes, bottom rail. Its foot is y = 0: hang it in the window."""
    z, P.soft = .035, .4
    P.box(slat, -w / 2, w / 2, h - .045, h, z - .025, z + .025)
    pitch = .042 if P.near else .125
    n = int((h - .07) / pitch)
    a = math.radians(tilt)
    d = .025 if P.near else .06
    dy, dz = d * math.sin(a), d * math.cos(a)
    for i in range(n):
        y = .03 + (h - .09) * (i + .5) / n
        p = [(-w / 2 + .004, y - dy, z + dz), (w / 2 - .004, y - dy, z + dz), (w / 2 - .004, y + dy, z - dz), (-w / 2 + .004, y + dy, z - dz)]
        P.poly(shade(slat, 1.0 if i % 2 else .97), p)
        P.poly(shade(slat, .9), p[::-1])
    P.box(slat, -w / 2, w / 2, .0, .022, z - .02, z + .02, skip="")
    if P.near:
        for x in (-w * .32, w * .32):
            P.poly(shade(slat, .8), [(x - .012, .02, z + .026), (x + .012, .02, z + .026), (x + .012, h - .04, z + .026), (x - .012, h - .04, z + .026)], two=True)
        P.tube(shade(slat, .85), [(-w / 2 + .06, h - .03, z + .03), (-w / 2 + .062, h * .42, z + .04)], .003, 4)


@part("blind_roller", "curtains", mount="wall", tint=("fabric",), w=1.0, h=.8)
def blind_roller(P, fabric="linen", w=1.0, h=.8):
    """Roller shade let down h metres; its bottom bar is y = 0."""
    P.soft = .4
    P.cyl(fabric, -w / 2, h - .025, .035, .025, w, 8, axis="x", caps="01")
    P.box(fabric, -w / 2 + .01, w / 2 - .01, .012, h - .02, .055, .057)
    P.bev(shade(fabric, .88), -w / 2 + .01, w / 2 - .01, 0, .025, .046, .064, .005, "tb")
    for s in (-1, 1):
        P.box("white", s * (w / 2 + .006) - .006, s * (w / 2 + .006) + .006, h - .06, h, 0, .06)
    P.tube("chrome", [(w / 2 - .015, h - .03, .062), (w / 2 - .015, h - .5, .062)], .0025, 3)


parts = family(__name__)
