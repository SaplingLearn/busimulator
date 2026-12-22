"""Shops and laundries. No brands: goods are plain coloured packets."""
import math

from ._draw import MATERIALS, family, lit, part, rng, shade
from .storage import clothes

GOODS = [(186, 58, 48), (222, 174, 66), (58, 104, 150), (74, 128, 84), (228, 222, 206), (150, 84, 52), (208, 120, 56), (92, 74, 118), (60, 66, 74), (206, 196, 164), (132, 170, 186), (166, 44, 74)]


def goods(P, x0, x1, y, z0, z1, h, key, kind="mixed", facing=1, back=False):
    """A shelf full of packets, tins and bottles from x0 to x1, standing on y, at most h high; fronts at z1.
    kind: boxes, tins, bottles, bags, mixed. facing: how many of one kind side by side before the next (1: 2 to 4). back: seen from
    behind too."""
    R = rng("goods", key)
    if not P.near:                                         # from afar: blocks of colour
        n = max(2, int((x1 - x0) / .3))
        for i in range(n):
            a, b = x0 + (x1 - x0) * i / n, x0 + (x1 - x0) * (i + 1) / n
            P.box(R.choice(GOODS), a, b, y, y + h * R.uniform(.7, .95), z0 + .02, z1 - .01, skip="kb" + ("l" if i else "") + ("r" if i < n - 1 else ""))
        return
    x = x0 + .005
    while x < x1 - .04:
        k = R.choice(("boxes", "boxes", "tins", "bottles", "bags")) if kind == "mixed" else kind
        c, c2 = R.sample(GOODS, 2)
        w = {"boxes": R.uniform(.08, .16), "tins": .078, "bottles": .075, "bags": R.uniform(.13, .19)}[k]
        H = {"boxes": R.uniform(.6, .95) * h, "tins": min(h * .9, .115), "bottles": min(h * .92, R.uniform(.22, .30)), "bags": R.uniform(.65, .9) * h}[k]
        m = facing if facing > 1 else R.randint(2, 4)
        z = z1 - R.uniform(.005, .03)
        for i in range(m):
            if x + w > x1:
                break
            a, b = x + .002, x + w - .002
            u = (a + b) / 2
            sweep = 180 if not back and x > x0 + .08 and x + w < x1 - .08 else 360     # only the half that is seen, but for the ends of a shelf
            if k == "boxes":
                P.box(c, a, b, y, y + H, z0 + .01, z, skip=("b" if back else "kb") + ("l" if i else ""))
                P.poly(c2, [(a + .008, y + H * .52, z + .0008), (b - .008, y + H * .52, z + .0008), (b - .008, y + H * .82, z + .0008), (a + .008, y + H * .82, z + .0008)])
            elif k == "tins":
                for q in range(2 if h > .235 else 1):
                    P.lathe([c, c2, c], [(w * .49, H * q), (w * .49, H * (q + .3)), (w * .49, H * (q + .66)), (w * .49, H * (q + 1) - .002)], u, y, z - w / 2, n=6, turn=180, sweep=sweep, caps="1")
            elif k == "bottles":
                P.lathe([c, c2, c, c], [(w * .47, 0), (w * .47, H * .22), (w * .47, H * .58), (w * .18, H * .84), (w * .17, H)], u, y, z - w / 2, n=6, turn=180, sweep=sweep, caps="1")
            else:
                f = z - .02
                P.poly(c, [(a, y, z), (b, y, z), (b, y + H * .5, z + .008), (a, y + H * .5, z + .008)])
                P.poly(c, [(a, y + H * .5, z + .008), (b, y + H * .5, z + .008), (b, y + H, f), (a, y + H, f)])
                P.poly(c, [(b, y, z), (b, y, z0 + .02), (b, y + H, f - .004), (b, y + H, f), (b, y + H * .5, z + .008)])
                P.poly(c, [(a, y, z0 + .02), (a, y, z), (a, y + H * .5, z + .008), (a, y + H, f), (a, y + H, f - .004)])
                P.poly(c, [(b, y, z0 + .02), (a, y, z0 + .02), (a, y + H, f - .004), (b, y + H, f - .004)])
                P.poly(c2, [(a + w * .15, y + H * .22, z + .0052), (b - w * .15, y + H * .22, z + .0052), (b - w * .15, y + H * .48, z + .0092), (a + w * .15, y + H * .48, z + .0092)])
            x += w
        x += R.uniform(.004, .02)


def _bay(P, w, h, d, ys, key, metal, kind="mixed", z=0.0):
    """One face of shop shelving from the back panel at z out to d: deeper bottom shelf, price rails, goods."""
    P.box(shade(metal, .9), -w / 2, w / 2, .1405, h, z, z + .0115, only="f")
    P.box(metal, -w / 2, w / 2, 0, .14, z, z + d, skip="k")
    for i, y in enumerate(ys):
        q = z + (d if i == 0 else d * .82)
        if i:
            P.box(metal, -w / 2, w / 2, y - .025, y, z + .012, q, skip="k")
        P.box("white", -w / 2, w / 2, y - .035, y - .002, q, q + .006, skip="k")
        if P.near:
            for j in range(6):                              # price tickets, blank
                x = -w / 2 + w * (j + .5) / 6
                P.poly("sign_yellow" if (i * 7 + j) % 5 == 0 else "paper", [(x - .025, y - .032, q + .0068), (x + .02, y - .032, q + .0068), (x + .02, y - .005, q + .0068), (x - .025, y - .005, q + .0068)])
        top = (ys[i + 1] - .03 if i + 1 < len(ys) else h + .04) - y - .03
        goods(P, -w / 2 + .01, w / 2 - .01, y + .001, z + .012, q - .01, min(top, .34), (key, i), kind)


@part("shelf_shop", "shop", mount="wall", tint=("metal",))
def shelf_shop(P, metal="pale", w=1.2, h=2.0, kind="mixed", key=1):
    """1.2 m of wall shelving full of goods: set it side by side, with another key or kind through fit()."""
    P.solid(-w / 2, w / 2, 0, 2, 0, .45)
    _bay(P, w, h, .45, (.14, .52, .86, 1.20, 1.54), ("wall", key), metal, kind)
    for x in (-w / 2, w / 2 - .02):
        P.box(shade(metal, .85), x + .002, x + .018, .1405, h, 0, .033)


@part("shelf_shop_drinks", "shop", mount="wall", tint=("metal",))
def shelf_shop_drinks(P, metal="pale"):
    """The same bay with bottles and tins."""
    shelf_shop(P, metal, kind="bottles", key=5)


@part("gondola", "shop", tint=("metal",), key=1)
@part("gondola_b", "shop", tint=("metal",), key=2)
def gondola(P, metal="pale", w=1.2, h=1.5, key=1):
    """Free-standing shop shelving, stocked on both sides, 1.2 m long: two kinds to set end to end."""
    P.solid(-w / 2, w / 2, 0, h, -.45, .45)
    for a in (0, 180):
        with P.at(ry=a):
            _bay(P, w, h, .45, (.14, .52, .84, 1.16), ("gondola", key, a), metal)
    P.box(metal, -w / 2 + .001, w / 2 - .001, .14, h, -.0115, .0115, only="lrt")


@part("gondola_end", "shop", tint=("metal",))
def gondola_end(P, metal="pale", w=.9, h=1.5):
    """End bay that closes a run of gondolas; its back is flat, at z = 0 (facing +z)."""
    P.solid(-w / 2, w / 2, 0, h, 0, .42)
    P.box(metal, -w / 2, w / 2, 0, h, -.02, .0115, skip="f")
    _bay(P, w, h, .42, (.14, .52, .84, 1.16), "end", metal, "boxes")


@part("fridge_drinks", "shop", mount="wall", tint=("body",), doors=1)
@part("fridge_drinks_double", "shop", mount="wall", tint=("body",), doors=2)
def fridge_drinks(P, body="charcoal", doors=1, h=2.0, d=.68):
    """Glass-door cooler with rows of bottles and cans, lit inside."""
    w = .70 * doors
    P.solid(-w / 2, w / 2, 0, h, 0, d)
    P.box(body, -w / 2, w / 2, 0, h, 0, d - .06, skip="fk")
    P.box("white", -w / 2 + .03, w / 2 - .03, .25, h - .22, .03, .04, only="f")
    for x, f in ((-w / 2 + .03, "r"), (w / 2 - .03, "l")):
        P.box("white", x - .004, x + .004, .25, h - .22, .03, d - .06, only=f)
    P.box(body, -w / 2, w / 2, .06, .25, d - .07, d - .03, skip="k")
    P.box("black", -w / 2, w / 2, 0, .06, d - .08, d - .062, only="f")
    P.box("black", -w / 2 + .03, w / 2 - .03, .10, .20, d - .03, d - .0292, only="f")
    P.box(body, -w / 2, w / 2, h - .22, h, d - .07, d - .02, skip="k")
    P.box(lit((196, 214, 224)), -w / 2 + .04, w / 2 - .04, h - .19, h - .03, d - .02, d - .019, only="f")
    P.box(shade("white", .8), -w / 2 + .03, w / 2 - .03, .245, .25, .04, d - .07, only="t")
    ys = (.25, .56, .87, 1.18, 1.46)
    for i, y in enumerate(ys):
        if i:
            P.box("pale", -w / 2 + .03, w / 2 - .03, y - .015, y, .04, d - .13, skip="klr")
        goods(P, -w / 2 + .035, w / 2 - .035, y + .001, .2 if P.near else .04, d - .14, min(.27, (ys[i + 1] if i < 4 else h - .22) - y - .03), ("cool", i, doors), "bottles" if i < 3 else "tins", 4)
    for k in range(doors):
        a, b = -w / 2 + .7 * k, -w / 2 + .7 * (k + 1)
        for x0, x1, y0, y1 in ((a, a + .045, .25, h - .22), (b - .045, b, .25, h - .22), (a + .045, b - .045, .25, .30), (a + .045, b - .045, h - .27, h - .22)):
            P.box("black", x0, x1, y0, y1, d - .061, d - .015)
        P.poly("glass", [(a + .045, .30, d - .03), (b - .045, .30, d - .03), (b - .045, h - .27, d - .03), (a + .045, h - .27, d - .03)])
        P.tube("chrome", [(b - .06, .85, d - .015), (b - .06, .85, d + .02), (b - .06, 1.25, d + .02), (b - .06, 1.25, d - .015)], .009, 5, caps=False)
    P.lamp(0, 1.2, d + .1, .5, "tube")


@part("freezer_chest", "shop", tint=("body",))
def freezer_chest(P, body="white", w=1.5, d=.7):
    """Low freezer with sliding glass lids."""
    P.solid(-w / 2, w / 2, 0, .9, -d / 2, d / 2)
    P.box("charcoal", -w / 2 + .02, w / 2 - .02, 0, .08, -d / 2 + .03, d / 2 - .03)
    P.box(body, -w / 2, w / 2, .08, .86, -d / 2, d / 2, skip="t")
    P.ring("charcoal", (-w / 2, w / 2, -d / 2, d / 2), (-w / 2 + .06, w / 2 - .06, -d / 2 + .06, d / 2 - .06), .86)
    P.well("white", -w / 2 + .06, w / 2 - .06, -d / 2 + .06, d / 2 - .06, .86, .26, .01, None)
    R = rng("ice")
    for i in range(8 if P.near else 4):
        n = 8 if P.near else 4
        x = -w / 2 + .09 + (w - .18) * i / n
        for j in range(3 if P.near else 1):
            z0, z1 = (-d / 2 + .09 + (d - .18) * j / 3, -d / 2 + .08 + (d - .18) * (j + 1) / 3) if P.near else (-d / 2 + .1, d / 2 - .1)
            P.box(R.choice(GOODS), x, x + (w - .18) / n - .008, .60, .60 + R.uniform(.06, .16), z0, z1, skip="b")
    for s in (-1, 1):
        x0, x1 = sorted((s * .0 - .02 * s, s * (w / 2 - .06)))
        y = .87 + .012 * (s > 0)
        P.poly("glass", [(x0, y, d / 2 - .06), (x1, y, d / 2 - .06), (x1, y, -d / 2 + .06), (x0, y, -d / 2 + .06)])
        P.box("charcoal", x0, x0 + .02, y - .004, y + .008, -d / 2 + .06, d / 2 - .06)
        P.box("charcoal", x1 - .02, x1, y - .004, y + .008, -d / 2 + .06, d / 2 - .06)


def till_(P, x, z, turn=0):
    """A card till: a tilted screen, a payment pad, a receipt printer, the clerk at -z."""
    with P.at(x, 0, z, ry=turn):
        P.bev("charcoal", -.09, .09, 0, .02, -.08, .08, .005, "tv")
        P.box("charcoal", -.02, .02, .02, .16, -.02, .02)
        with P.at(0, .14, .0, ry=180, rx=-22):
            P.bev("black", -.17, .17, .0, .24, .0, .025, .006)
            P.box("screen", -.155, .155, .015, .225, .025, .0256, only="f")
        P.box("black", -.05, .05, .16, .24, .03, .036)
        P.box("charcoal", .22, .36, 0, .13, -.08, .08)
        P.poly("paper", [(.25, .13, .02), (.33, .13, .02), (.33, .19, .035), (.25, .19, .035)], two=True)
        with P.at(-.27, .035, .12, rx=28):
            P.box("black", -.04, .04, .01, .03, -.075, .075)
            P.box("screen", -.032, .032, .03, .0308, -.065, -.02, only="t")
            for i in range(4 if P.near else 0):
                for j in range(3):
                    P.box("pale", -.03 + .021 * j, -.013 + .021 * j, .03, .0315, -.008 + .018 * i, .004 + .018 * i, only="t")


@part("till", "shop", mount="top")
def till(P):
    """Card till with its payment pad and receipt printer. The clerk stands at -z."""
    till_(P, 0, 0)


@part("counter_shop", "shop", tint=("body", "top"))
def counter_shop(P, body="oak", top="white", w=1.8, d=.65, h=.95):
    """Shop counter with a panelled front (+z), a till and a small rack of sweets; open behind for the clerk."""
    P.solid(-w / 2, w / 2, 0, h, -d / 2, d / 2)
    P.box("black", -w / 2 + .03, w / 2 - .03, 0, .1, -d / 2 + .04, d / 2 - .04)
    P.box(body, -w / 2, w / 2, .1, h - .04, -d / 2, d / 2, skip="tk")
    P.box(shade(body, .7), -w / 2 + .02, w / 2 - .02, .12, h - .06, -d / 2 + .25, -d / 2 + .252, only="k")
    P.box(shade(body, .85), -w / 2 + .02, w / 2 - .02, .08, .12, -d / 2 + .001, -d / 2 + .25, skip="flr")
    P.box(shade(body, .85), -w / 2 + .02, w / 2 - .02, .5, .52, -d / 2 + .001, -d / 2 + .25, skip="flr")
    for x in (-w / 2, w / 2 - .02):
        P.box(shade(body, .9), x, x + .02, .1, h - .04, -d / 2, -d / 2 + .25, only="k" + ("r" if x < 0 else "l"))
    for i in range(3):
        a, b = -w / 2 + .02 + (w - .04) * i / 3, -w / 2 + .02 + (w - .04) * (i + 1) / 3
        P.panel(body, a, b, .12, h - .06, d / 2 + .001, .05, .008, .012)
    P.bev(top, -w / 2 - .02, w / 2 + .02, h - .04, h, -d / 2 - .01, d / 2 + .03, .006, "tb")
    with P.at(-.2, h, -.05):
        till_(P, 0, 0)
    with P.at(w / 2 - .30, h, .12):
        for j in range(3):
            P.box("pale", -.2, .2, .05 * j, .05 * j + .008, -.06 - .05 * j, 0 - .05 * j, skip="b")
            goods(P, -.19, .19, .05 * j + .008, -.05 - .05 * j, -.005 - .05 * j, .075, ("sweet", j), "boxes", back=True)


@part("checkout", "shop", tint=("body",))
def checkout(P, body="pale", w=2.4, d=1.0, h=.9):
    """Supermarket checkout: a belt, a scanner, a till on a post, a bagging end. The clerk sits at -z."""
    P.solid(-w / 2, w / 2, 0, h, -.3, .45)
    P.box("charcoal", -w / 2 + .03, w / 2 - .03, 0, .1, -.26, .42)
    P.box(body, -w / 2, w / 2, .1, h - .03, -.3, .45, skip="t")
    P.box("sign_blue", -w / 2, w / 2, .55, .63, .45, .452, only="f")
    P.box("stainless", -w / 2 - .01, w / 2 + .01, h - .03, h, -.31, .46, skip="b")
    P.box("rubber", -w / 2 + .06, .25, h, h + .012, -.20, .32)
    P.box("stainless", .32, .72, h, h + .02, -.20, .32)
    P.box("glass", .42, .62, h + .02, h + .0208, -.05, .17, only="t")
    P.box("black", .40, .64, h + .02, h + .16, .32, .36)
    P.tube("steel", [(.85, h, -.20), (.85, h + .45, -.20)], .02, 6)
    with P.at(.85, h + .38, -.18, ry=205, rx=-12):
        P.bev("black", -.17, .17, 0, .24, 0, .03, .006)
        P.box("screen", -.155, .155, .015, .225, .03, .0306, only="f")
    with P.at(.80, h + .22, .10):
        P.box("black", -.04, .04, 0, .16, 0, .03)
    P.tube("steel", [(-w / 2 + .1, h, -.25), (-w / 2 + .1, 1.75, -.25)], .018, 6)
    P.box(lit((226, 232, 236)), -w / 2, -w / 2 + .2, 1.75, 1.95, -.29, -.21)
    P.text("sign_blue", "1", -w / 2 + .1, 1.79, -.2085, .12)
    with P.at(-.55, h + .012, .05):
        goods(P, -.35, .35, 0, -.08, .08, .26, "belt", back=True)


@part("rack_clothes", "shop")
def rack_clothes(P, w=1.4):
    """Rolling rail of clothes."""
    P.solid(-w / 2, w / 2, 0, 1.5, -.25, .25)
    for x in (-w / 2, w / 2):
        P.tube("chrome", [(x, .07, 0), (x, 1.62, 0)], .014, 6)
        P.tube("chrome", [(x, .07, -.25), (x, .07, .25)], .014, 6)
        for z in (-.25, .25):
            P.cyl("black", x - .01, .032, z, .032, .02, 8, axis="x", caps="01")
    P.tube("chrome", [(-w / 2, .20, 0), (w / 2, .20, 0)], .010, 6)
    clothes(P, -w / 2 + .03, w / 2 - .03, 1.62, 0, "rack", 18)


@part("rack_round", "shop")
def rack_round(P, r=.38):
    """Round clothes rack."""
    P.solid(-.6, .6, 0, 1.4, -.6, .6)
    P.tube("chrome", [(0, 0, 0), (0, 1.3, 0)], .018, 6)
    for a in (0, 90):
        with P.at(ry=a):
            P.tube("chrome", [(-.40, .015, 0), (.40, .015, 0)], .014, 5)
            P.tube("chrome", [(-r, 1.30, 0), (r, 1.30, 0)], .010, 5)
    k = 16 if P.near else 8
    P.tube("chrome", [(r * math.cos(2 * math.pi * i / k), 1.32, r * math.sin(2 * math.pi * i / k)) for i in range(k)], .012, 5, closed=True)
    R = rng("round")
    n = 20 if P.near else 8
    cs = ["navy", "linen", "red", "forest", "cloth", "mustard", "teal", "plum", "burgundy", "blue"]
    for i in range(n):
        c, L, w = shade(R.choice(cs), R.choice((.85, 1.0))), R.uniform(.62, .85), .022 if P.near else .06
        with P.at(ry=360 * i / n):
            z = r
            o = [(z - .20, 1.18), (z - .17, 1.26 - L), (z + .19, 1.26 - L), (z + .23, 1.18), (z + .05, 1.255), (z - .03, 1.255)]
            P.ext(c, o, -w, w, "x")


@part("table_display", "shop", tint=("wood",))
def table_display(P, wood="oak_light", w=1.5, d=.9):
    """Shop table with piles of folded clothes."""
    P.solid(-w / 2, w / 2, 0, .8, -d / 2, d / 2)
    P.bev(wood, -w / 2, w / 2, .74, .78, -d / 2, d / 2, .006, "tb")
    P.box(wood, -w / 2 + .05, w / 2 - .05, .64, .74, -d / 2 + .05, d / 2 - .05, skip="tb")
    P.feet(wood, -w / 2 + .08, w / 2 - .08, -d / 2 + .08, d / 2 - .08, .74, .035)
    P.box(wood, -w / 2 + .1, w / 2 - .1, .22, .245, -d / 2 + .1, d / 2 - .1)
    R = rng("folded")
    cs = ["navy", "linen", "red", "forest", "cloth", "mustard", "teal", "plum", "rose", "blue"]
    for i in range(4):
        for j in range(2):
            x, z = -w / 2 + w * (i + .5) / 4, (-.21, .21)[j]
            c, m = R.choice(cs), R.randint(3, 6)
            for k in range(m if P.near else 1):
                y = .78 + .028 * k
                P.bev(c, x - .135, x + .135, y, y + (.026 if P.near else .028 * m), z - .16, z + .16, .008, "t", skip="b") if k == m - 1 or not P.near else P.box(shade(c, .8 + .2 * (k % 2)), x - .135, x + .135, y, y + .026, z - .16, z + .16, skip="tb")


@part("mannequin", "shop", tint=("dress",))
def mannequin(P, dress="teal"):
    """Dressmaker's figure in a plain dress on a stand, without a head."""
    P.solid(-.2, .2, 0, 1.6, -.15, .15)
    P.lathe("chrome", [(.17, 0), (.17, .012), (.02, .02)], n=12)
    P.tube("chrome", [(0, .02, 0), (0, .7, 0)], .012, 6, caps=False)
    n = 12 if P.near else 8
    rows = [(.62, .22, .15), (.80, .20, .135), (.92, .175, .12), (1.05, .13, .095), (1.18, .155, .115), (1.30, .18, .115), (1.40, .175, .085), (1.44, .07, .055), (1.50, .052, .05)]
    ring = lambda y, a, b: [(a * math.cos(2 * math.pi * k / n), y, -b * math.sin(2 * math.pi * k / n)) for k in range(n)]
    for i, ((y0, a0, b0), (y1, a1, b1)) in enumerate(zip(rows, rows[1:])):
        p, q = ring(y0, a0, b0), ring(y1, a1, b1)
        for k in range(n):
            j = (k + 1) % n
            P.poly("linen" if i > 5 else dress, [p[k], p[j], q[j], q[k]])
    P.poly("oak", [p for p in ring(1.50, .052, .05)][:8])
    if n > 8:
        p = ring(1.50, .052, .05)
        P.poly("oak", [p[0]] + p[7:])


@part("vending_drinks", "shop", mount="wall", tint=("body",))
def vending_drinks(P, body="sign_blue", w=.95, h=1.83, d=.82):
    """Drinks machine: a lit front with bottles behind glass, a panel, a chute."""
    P.solid(-w / 2, w / 2, 0, h, 0, d)
    P.box(shade(body, .7), -w / 2, w / 2, .04, h, .02, d - .10, skip="fk")
    P.box("black", -w / 2 + .03, w / 2 - .03, 0, .04, .05, d - .12)
    f = d - .02
    x1 = w / 2 - .26
    P.box(body, x1, w / 2, .04, h, d - .10, f, skip="k")
    for x0, x2, y0, y1 in ((-w / 2, -w / 2 + .05, .04, h), (-w / 2 + .05, x1, .04, .42), (-w / 2 + .05, x1, h - .07, h)):
        P.box(body, x0, x2, y0, y1, d - .10, f, skip="k")
    P.box(lit((206, 222, 230)), -w / 2 + .05, x1, .42, h - .07, d - .30, d - .299, only="f")
    P.box("pale", -w / 2 + .05, x1, .42, .425, d - .30, d - .06, only="t")
    P.box("pale", -w / 2 + .05, x1, h - .072, h - .07, d - .30, d - .06, only="b")
    for x, k in ((-w / 2 + .05, "r"), (x1, "l")):
        P.box("pale", x - .0005, x + .0005, .42, h - .07, d - .30, d - .10, only=k)
    for i in range(5):
        y = .44 + .265 * i
        P.box("steel", -w / 2 + .05, x1, y - .012, y, d - .30, d - .16, skip="klr")
        goods(P, -w / 2 + .055, x1 - .005, y, d - .29, d - .17, .23, ("vend", i), "bottles" if i < 3 else "tins", 3)
    P.poly("glass", [(-w / 2 + .05, .42, d - .06), (x1, .42, d - .06), (x1, h - .07, d - .06), (-w / 2 + .05, h - .07, d - .06)])
    P.box("black", -w / 2 + .12, x1 - .06, .14, .32, f, f + .004, skip="k")
    P.box("screen", x1 + .04, w / 2 - .04, 1.36, 1.52, f, f + .002, only="f")
    _pad(P, (x1 + w / 2) / 2, 1.20, f)
    P.box("black", x1 + .07, w / 2 - .07, .92, .99, f, f + .010, skip="k")
    P.lamp(-.1, 1.1, d + .1, .5, "tube")


def _pad(P, x, y, z):
    """A keypad, a note slot and a card reader, y the middle of the keys."""
    if not P.near:
        return
    for i in range(4):
        for j in range(3):
            P.box("pale", x - .042 + .03 * j, x - .020 + .03 * j, y - .05 + .03 * i, y - .028 + .03 * i, z, z + .003, skip="k")
    P.box("black", x - .045, x + .045, y - .13, y - .115, z, z + .003, skip="k")


@part("vending_snacks", "shop", mount="wall", tint=("body",))
def vending_snacks(P, body="charcoal", w=1.0, h=1.83, d=.85):
    """Snack machine with coils of packets behind glass."""
    P.solid(-w / 2, w / 2, 0, h, 0, d)
    P.box(body, -w / 2, w / 2, .04, h, .02, d - .06, skip="fk")
    P.box("black", -w / 2 + .03, w / 2 - .03, 0, .04, .05, d - .1)
    x1, f = w / 2 - .24, d
    P.box(body, x1, w / 2, .04, h, d - .06, f, skip="k")
    for x0, x2, y0, y1 in ((-w / 2, -w / 2 + .04, .04, h), (-w / 2 + .04, x1, .04, .44), (-w / 2 + .04, x1, h - .05, h)):
        P.box(body, x0, x2, y0, y1, d - .06, f, skip="k")
    P.box("black", -w / 2 + .04, x1, .44, h - .05, d - .45, d - .449, only="f")
    for x, k in ((-w / 2 + .04, "r"), (x1, "l")):
        P.box("charcoal", x - .0005, x + .0005, .44, h - .05, d - .45, d - .06, only=k)
    P.box("charcoal", -w / 2 + .04, x1, .44, .442, d - .45, d - .06, only="t")
    P.box("charcoal", -w / 2 + .04, x1, h - .052, h - .05, d - .45, d - .06, only="b")
    P.box("tube", -w / 2 + .042, -w / 2 + .052, .5, h - .1, d - .09, d - .07, only="rk")
    R = rng("snack")
    cols = 6
    for i in range(6):
        y = .47 + .215 * i
        P.box("steel", -w / 2 + .04, x1, y - .015, y, d - .44, d - .14, skip="klr")
        for j in range(cols):
            m = (x1 + w / 2 - .04) / cols
            x = -w / 2 + .04 + m * (j + .5)
            c, c2 = R.sample(GOODS, 2)
            hh = R.uniform(.11, .17)
            P.box(c, x - m * .38, x + m * .38, y + .012, y + hh, d - .22, d - .17, skip="kb" + ("" if P.near else "lr"))
            if P.near:
                P.poly(c2, [(x - m * .3, y + .012 + hh * .35, d - .1692), (x + m * .3, y + .012 + hh * .35, d - .1692), (x + m * .3, y + hh * .8, d - .1692), (x - m * .3, y + hh * .8, d - .1692)])
                P.tube("steel", [(x - m * .3, y + .01, d - .15), (x, y + .075, d - .145), (x + m * .3, y + .01, d - .15)], .002, 3, caps=False)
                P.box("paper", x - .012, x + .012, y - .013, y - .002, d - .14, d - .139, only="f")
    P.poly("glass", [(-w / 2 + .04, .44, d - .03), (x1, .44, d - .03), (x1, h - .05, d - .03), (-w / 2 + .04, h - .05, d - .03)])
    P.box("black", -w / 2 + .12, x1 - .08, .16, .36, f, f + .004, skip="k")
    P.box(lit((90, 200, 140)), x1 + .05, w / 2 - .05, 1.34, 1.38, f, f + .002, only="f")
    _pad(P, (x1 + w / 2) / 2, 1.18, f)
    P.box("black", x1 + .07, w / 2 - .07, .90, .97, f, f + .010, skip="k")
    P.lamp(-.1, 1.1, d + .1, .4, "tube")


@part("display_case", "shop", tint=("wood",))
def display_case(P, wood="oak_dark", w=1.2, d=.55, h=1.0):
    """Glass-topped display counter with small things on two shelves."""
    P.solid(-w / 2, w / 2, 0, h, -d / 2, d / 2)
    P.bev(wood, -w / 2, w / 2, 0, .42, -d / 2, d / 2, .008, "tv")
    for x in (-w / 2, w / 2 - .02):
        for z in (-d / 2, d / 2 - .02):
            P.box(wood, x, x + .02, .42, h - .02, z, z + .02, skip="tb")
    for x0, x1, z0, z1 in ((-w / 2, w / 2, -d / 2, -d / 2 + .02), (-w / 2, w / 2, d / 2 - .02, d / 2), (-w / 2, -w / 2 + .02, -d / 2 + .02, d / 2 - .02), (w / 2 - .02, w / 2, -d / 2 + .02, d / 2 - .02)):
        P.box(wood, x0, x1, h - .02, h, z0, z1)
    P.poly("glass", [(-w / 2 + .02, h - .005, d / 2 - .02), (w / 2 - .02, h - .005, d / 2 - .02), (w / 2 - .02, h - .005, -d / 2 + .02), (-w / 2 + .02, h - .005, -d / 2 + .02)])
    for z in (d / 2 - .01,):
        P.poly("glass", [(-w / 2 + .02, .42, z), (w / 2 - .02, .42, z), (w / 2 - .02, h - .02, z), (-w / 2 + .02, h - .02, z)], two=True)
    for s in (-1, 1):
        P.poly("glass", [(s * (w / 2 - .01), .42, -s * (d / 2 - .02) * -1), (s * (w / 2 - .01), .42, -s * (d / 2 - .02)), (s * (w / 2 - .01), h - .02, -s * (d / 2 - .02)), (s * (w / 2 - .01), h - .02, s * (d / 2 - .02))], two=True)
    P.box(wood, -w / 2 + .02, w / 2 - .02, .42, h - .02, -d / 2 + .004, -d / 2 + .012, only="fk")
    P.box("glass", -w / 2 + .02, w / 2 - .02, .70, .706, -d / 2 + .03, d / 2 - .06, skip="lrk")
    R = rng("case")
    for y, n in ((.421, 6), (.7065, 6)):
        for i in range(n if P.near else 3):
            m = n if P.near else 3
            x, s = -w / 2 + .1 + (w - .2) * (i + .5) / m, R.uniform(.03, .06)
            k = R.choice(("box", "vase", "bowl"))
            c = R.choice(("brass", "slate_blue/plain", "terracotta", "porcelain", "burgundy/plain", "forest/plain"))
            z = R.uniform(-.10, .10)
            if k == "box" or not P.near:
                P.box(c, x - s, x + s, y, y + s * 1.4, z - s, z + s, skip="b")
            else:
                P.lathe(c, [(s * .5, 0), (s, s * .8), (s * .5, s * 1.9), (s * .7, s * 2.2), (s * .3, s * 1.9), (0, s * 1.9)] if k == "vase" else [(s * .4, 0), (s * 1.1, s * .9), (s, s * .92), (0, s * .3)], x, y, z, n=8)


@part("cart_shopping", "shop")
def cart_shopping(P):
    """Wire shopping trolley."""
    P.solid(-.28, .28, 0, 1.0, -.45, .42)
    b = [(-.20, .52, .40), (.20, .52, .40), (.24, .56, -.34), (-.24, .56, -.34)]
    t = [(-.24, .84, .44), (.24, .84, .44), (.28, .92, -.40), (-.28, .92, -.40)]
    for q in (b, t):
        P.tube("chrome", q, .007 if P.near else .012, 5, closed=True)
    n = 7 if P.near else 0
    lerp = lambda p, q, k: tuple(a + (c - a) * k for a, c in zip(p, q))
    for i in range(4):
        j = (i + 1) % 4
        for k in range(1, n):
            P.tube("chrome", [lerp(b[i], b[j], k / n), lerp(t[i], t[j], k / n)], .0025, 3, caps=False)
        for k in (.35, .7) if P.near else ():
            P.tube("chrome", [lerp(b[i], t[i], k), lerp(b[j], t[j], k)], .003, 3, caps=False)
    for k in range(1, n):
        P.tube("chrome", [lerp(b[0], b[3], k / n), lerp(b[1], b[2], k / n)], .0025, 3, caps=False)
    if not P.near:
        P.poly("steel", [b[0], b[1], b[2], b[3]], two=True)
        for i in range(4):
            P.poly("pale", [lerp(b[i], t[i], .5), lerp(b[(i + 1) % 4], t[(i + 1) % 4], .5), t[(i + 1) % 4], t[i]], two=True)
    P.tube("sign_red", [(-.27, .98, -.45), (.27, .98, -.45)], .014, 6)
    for s in (-1, 1):
        P.tube("chrome", [(s * .27, .98, -.45), (s * .26, .56, -.34), (s * .25, .16, -.34), (s * .20, .14, .36)], .011, 5)
        for z in (-.32, .34):
            P.cyl("black", s * (.25 if z < 0 else .20) - .012, .06, z, .06, .024, 10, axis="x", caps="01")


# ---- laundry -----------------------------------------------------------------------------------------

def _drum(P, y, z, r=.19, glass=True):
    """A round door with a chrome ring and a dark pane."""
    P.lathe(["chrome", "chrome", "charcoal", "charcoal"], [(r + .04, 0), (r + .045, .025), (r, .035), (r - .02, .02), (r - .025, .012)], 0, y, z, "z", 18)
    P.lathe("mirror", [(r - .02, .014), (r * .5, .034), (0, .04)], 0, y, z, "z", 18)
    P.box("chrome", r + .02, r + .055, y - .05, y + .05, z, z + .045)


@part("washer", "shop", mount="wall", tint=("body",))
def washer(P, body="white", w=.69, h=1.02, d=.75):
    """Front-loading drum washer for a laundry room."""
    P.solid(-w / 2, w / 2, 0, h, 0, d)
    P.bev(body, -w / 2 + .003, w / 2 - .003, .02, h, .02, d, .010, "tv")
    P.box("black", -w / 2 + .03, w / 2 - .03, 0, .02, .06, d - .05)
    P.box(shade(body, .92), -w / 2 + .02, w / 2 - .02, h - .20, h - .03, d, d + .006, skip="k")
    P.box("screen", -.02, .15, h - .15, h - .08, d + .006, d + .0072, only="f")
    P.cyl("chrome", .24, h - .115, d + .006, .032, .02, 12, axis="z")
    P.box("pale", -w / 2 + .05, -w / 2 + .24, h - .17, h - .06, d + .006, d + .012, skip="k")
    P.box("black", .16, .20, h - .185, h - .175, d + .006, d + .009, only="f")
    _drum(P, .50, d)
    P.box(shade(body, .9), -w / 2 + .06, -w / 2 + .20, .07, .17, d, d + .003, skip="k")


@part("dryers_stacked", "shop", mount="wall", tint=("body",))
def dryers_stacked(P, body="white", w=.69, h=1.93, d=.72):
    """Two tumble dryers one above the other, with coin and card panel."""
    P.solid(-w / 2, w / 2, 0, h, 0, d)
    P.bev(body, -w / 2 + .003, w / 2 - .003, .03, h, .02, d, .010, "tv")
    P.box("black", -w / 2 + .03, w / 2 - .03, 0, .03, .06, d - .05)
    P.box(shade(body, .6), -w / 2 + .003, w / 2 - .003, h / 2 - .003, h / 2 + .003, d, d + .001, only="f")
    for y in (.44, h / 2 + .46):
        with P.at(-.05):
            _drum(P, y, d, .215)
    for y in (.80, h / 2 + .82):
        P.box("screen", -.06, .10, y, y + .055, d, d + .002, only="f")
        P.cyl("chrome", .20, y + .028, d, .026, .018, 10, axis="z")
        P.box("black", .24, .30, y - .30, y - .10, d, d + .008, skip="k")


@part("laundry_cart", "shop")
def laundry_cart(P):
    """Canvas laundry trolley with a hanging bar."""
    P.solid(-.45, .45, 0, .8, -.28, .28)
    for sx in (-1, 1):
        for sz in (-1, 1):
            P.cyl("black", sx * .36 - .012, .05, sz * .22, .05, .024, 8, axis="x", caps="01")
            P.tube("chrome", [(sx * .36, .10, sz * .22), (sx * .42, .78, sz * .26)], .010, 5)
        P.tube("chrome", [(sx * .43, .78, 0), (sx * .43, 1.65, 0)], .012, 5)
    P.tube("chrome", [(-.43, 1.65, 0), (.43, 1.65, 0)], .012, 5)
    for x0, x1, z0, z1 in ((-.36, .36, -.22, .22),):
        a = [(-.36, .22), (.36, .22), (.36, -.22), (-.36, -.22)]
        b = [(-.42, .26), (.42, .26), (.42, -.26), (-.42, -.26)]
        for i in range(4):
            j = (i + 1) % 4
            P.poly("navy", [(a[i][0], .14, a[i][1]), (a[j][0], .14, a[j][1]), (b[j][0], .76, b[j][1]), (b[i][0], .76, b[i][1])], two=True)
        P.poly("linen", [(-.38, .55, .24), (.38, .55, .24), (.38, .55, -.24), (-.38, .55, -.24)])
    for i, c in enumerate(("white/fabric", "slate_blue/fabric", "rose", "white/fabric")):
        P.ball(c, -.26 + .17 * i, .57, .06 * (-1) ** i, .13, 7, .55)


@part("table_laundry", "shop", tint=("top",))
def table_laundry(P, top="white", w=1.8, d=.9):
    """Folding table for a laundry with a shelf under it and folded towels."""
    P.solid(-w / 2, w / 2, 0, .9, -d / 2, d / 2)
    P.bev(top, -w / 2, w / 2, .86, .90, -d / 2, d / 2, .005, "tb")
    P.feet("steel", -w / 2 + .06, w / 2 - .06, -d / 2 + .06, d / 2 - .06, .86, .022)
    P.box(top, -w / 2 + .05, w / 2 - .05, .28, .30, -d / 2 + .05, d / 2 - .05)
    for i, (c, m) in enumerate((("white/fabric", 5), ("slate_blue/fabric", 3), ("rose", 4))):
        for k in range(m if P.near else 1):
            P.bev(shade(c, .92 + .08 * (k % 2)), -.65 + .36 * i, -.36 + .36 * i, .90 + .032 * k, .90 + (.031 * (k + 1) if P.near else .032 * m), -.15, .22, .010, "tv", skip="b")


parts = family(__name__)
