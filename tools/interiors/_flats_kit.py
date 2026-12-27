"""Furniture that only flats_shops.py needs: rows of desks as one piece, bicycles and their racks, a pool table,
paper lanterns, reams of paper, a noodle counter's pots. Drawn like the parts in kit/ (see kit/_draw.py); every name starts with flats_.
Plain shapes of our own, no brands, no words. All sizes ESTIMATE from ordinary furniture."""
import math

from .kit import _draw as kit
from .kit._draw import arc, lit, part, rng, shade

STEEL, DARK = "steel", (58, 60, 62)


# ---- offices ---------------------------------------------------------------------------------------

def _task(P, fabric):
    """A plain office chair, seen by the dozen: a fifth of the kit's own."""
    P.solid(-.26, .26, 0, .95, -.26, .26)
    for a in (0, 72, 144, 216, 288) if P.near else (45, 135):
        with P.at(ry=a):
            P.box("black", -.02, .02, .05, .085, 0 if P.near else -.26, .28)
    P.cyl("black", 0, .08, 0, .028, .36, 5, caps="")
    P.bev(fabric, -.24, .24, .43, .50, -.23, .25, .03, "tv")
    with P.at(0, .50, -.21, rx=-7):
        P.box("black", -.03, .03, 0, .16, -.045, -.02)
        P.bev(fabric, -.22, .22, .12, .52, -.03, .015, .025, "tv" if P.near else "")
    for s in (-1, 1):
        P.box("black", *sorted((s * .25, s * .29)), .66, .69, -.14, .12)
        P.box("black", *sorted((s * .26, s * .28)), .46, .66, -.03, .0)


@part("flats_desks_4", "flats", tint=("fabric", "screen"), w=1.5, d=.75)
@part("flats_desks_4_long", "flats", tint=("fabric", "screen"), w=1.8, d=.80)
def desks(P, fabric="orange", screen="slate_blue/fabric", top="oak_light", leg="white", w=1.5, d=.75):
    """Four desks back to back with felt between them, screens, lamps and chairs, as one piece."""
    R = rng("desks", w)
    P.solid(-w, w, 0, .74, -d, d)
    P.solid(-w, w, .74, 1.16, -.04, .04)
    P.box(screen, -w + .03, w - .03, .60, 1.16, -.018, .018)
    P.box("aluminium", -w + .03, w - .03, 1.16, 1.175, -.02, .02)
    for x in (-w + .04, 0, w - .04):
        for z in (-d + .06, d - .06):
            P.box(leg, x - .025, x + .025, 0, .70, z - .025, z + .025)
        P.box(leg, x - .02, x + .02, .65, .70, -d + .08, d - .08, skip="tfk")
    for s in (0, 180):
        with P.at(ry=s):
            P.box("charcoal", -w + .2, w - .2, .55, .62, .04, .16, skip="kt")      # the tray for the wires
            for k in (-1, 1):
                x = k * w / 2
                P.bev(top, *sorted((k * .004, k * (w - .004))), .705, .735, .022, d, .004, "t")
                P.box("white", *sorted((k * (w - .44), k * (w - .06))), .06, .64, .14, d - .1, skip="k")      # drawers on wheels
                for y in (.26, .45):
                    P.box("pale", *sorted((k * (w - .43), k * (w - .07))), y, y + .004, d - .1, d - .097, only="f") if P.near else None
                P.box("charcoal", x - .30, x + .30, .86, 1.20, .155, .175)
                P.box("screen", x - .285, x + .285, .875, 1.185, .175, .1765, only="f")
                P.box("charcoal", x - .025, x + .025, .735, .90, .14, .16)
                P.box("charcoal", x - .11, x + .11, .735, .745, .09, .24)
                P.box("pale", x - .20, x + .20, .735, .75, .34, .47)
                P.box("pale", x + .25, x + .30, .735, .76, .37, .45)
                y = R.random()
                if y < .5:
                    P.box("paper", x - .52, x - .30, .735, .75 + .02 * R.random(), .30, .60)
                if y > .3:
                    P.cyl(R.choice(("red", "teal/plain", "mustard/plain", "white")), x + .42, .735, .33, .04, .095, 6)
                if y > .7:
                    P.box(R.choice(("navy", "red", "mustard")), x + .40, x + .60, .735, .80, .14, .22)
                with P.at(x + R.uniform(-.12, .12), 0, d + R.uniform(.22, .42), ry=180 + R.uniform(-35, 35)):
                    _task(P, fabric)


@part("flats_booth", "flats", tint=("felt",))
def phone_booth(P, felt="mustard", shell="ply", w=1.10, d=1.05, h=2.25):
    """A box to telephone in: felt inside, a shelf, a stool, a lamp, a glass door standing shut."""
    P.solid(-w / 2, w / 2, 0, h, -d / 2, d / 2)
    for s in (-1, 1):
        P.box(shell, *sorted((s * w / 2, s * (w / 2 - .05))), 0, h, -d / 2, d / 2)
        P.box(felt, *sorted((s * (w / 2 - .05), s * (w / 2 - .06))), .1, h - .08, -d / 2 + .05, d / 2 - .04, only="l" if s > 0 else "r")
    P.box(shell, -w / 2 + .05, w / 2 - .05, 0, h, -d / 2, -d / 2 + .04)
    P.box(felt, -w / 2 + .05, w / 2 - .05, .1, h - .08, -d / 2 + .04, -d / 2 + .05, only="f")
    P.box(shell, -w / 2 + .05, w / 2 - .05, h - .08, h, -d / 2 + .04, d / 2)
    P.box("charcoal", -w / 2 + .05, w / 2 - .05, .0, .10, -d / 2 + .04, d / 2, skip="k")
    P.box("oak_light", -w / 2 + .06, w / 2 - .06, .98, 1.01, -d / 2 + .05, -d / 2 + .38)
    P.cyl("chrome", 0, .10, .05, .025, .56, 6, caps="")
    P.cyl("black", 0, .66, .05, .17, .05, 10)
    P.box(lit("tube"), -.22, .22, h - .095, h - .082, -.10, .10, only="b")
    for x0, x1, y0, y1 in ((-w / 2 + .05, -w / 2 + .11, .10, h - .08), (w / 2 - .11, w / 2 - .05, .10, h - .08), (-w / 2 + .11, w / 2 - .11, .10, .20), (-w / 2 + .11, w / 2 - .11, h - .15, h - .08)):
        P.box("black", x0, x1, y0, y1, d / 2 - .035, d / 2 - .005)
    P.poly("glass", [(-w / 2 + .11, .20, d / 2 - .02), (w / 2 - .11, .20, d / 2 - .02), (w / 2 - .11, h - .15, d / 2 - .02), (-w / 2 + .11, h - .15, d / 2 - .02)])
    P.tube("chrome", [(w / 2 - .16, .85, d / 2 - .005), (w / 2 - .16, .85, d / 2 + .04), (w / 2 - .16, 1.25, d / 2 + .04), (w / 2 - .16, 1.25, d / 2 - .005)], .010, 5)
    P.lamp(0, h - .2, 0, .4, "tube")


@part("flats_pinboard", "flats", mount="wall", tint=("board",))
def pinboard(P, board="cork", w=2.4, h=1.3, y=.85):
    """A big board with plain coloured sheets, threads and small sketches on it."""
    R = rng("pinboard")
    P.box("black", -w / 2, w / 2, y, y + h, 0, .02, skip="k")
    P.box(board, -w / 2 + .02, w / 2 - .02, y + .02, y + h - .02, .02, .022, only="f")
    for i in range(7):
        for j in range(3):
            if R.random() < .16:
                continue
            a, b = R.uniform(.20, .28), R.uniform(.22, .34)
            x, q = -w / 2 + .10 + i * .325, y + .08 + j * .40
            c = R.choice(("paper", "paper", "white", "mustard/plain", "teal/plain", "rose/plain", "slate_blue", "red/plain"))
            P.box(c, x, x + a, q, q + b, .022, .0235, only="f")
            if c in ("paper", "white") and P.near:
                for k in range(R.randint(1, 3)):
                    g = R.choice(("charcoal", "terracotta", "teal/plain", "mustard/plain"))
                    u, v = x + .02 + R.random() * .08, q + .03 + .08 * k
                    P.box(g, u, u + R.uniform(.05, .11), v, v + R.uniform(.02, .05), .0235, .0242, only="f")


@part("flats_model", "flats", mount="top")
def model(P, base="ply"):
    """A model of streets and houses under a lamp: blocks of card and wood of no real place."""
    R = rng("model")
    P.box(base, -.60, .60, 0, .03, -.42, .42)
    P.box("white", -.58, .58, .03, .034, -.40, .40, only="t")
    for i in range(7):
        for j in range(5):
            if (i == 3 and j != 2) or R.random() < .12:
                continue
            x, z = -.51 + .17 * i, -.32 + .16 * j
            a, b, h = R.uniform(.05, .065), R.uniform(.045, .06), R.choice((.05, .06, .08, .08, .12, .2))
            P.box("white" if R.random() < .8 else "terracotta", x - a, x + a, .034, .034 + h, z - b, z + b)
    for k in range(9 if P.near else 0):
        P.cyl("leaf_pale", -.02 + R.uniform(-.02, .02), .034, -.36 + .09 * k, .022, .05, 5, r1=.004)


@part("flats_field", "flats", mount="wall", tint=("one", "two"))
def field(P, one="terracotta", two="cream/plain", w=2.2, h=1.3, y=.95):
    """A large picture of our own: two fields of colour and a line."""
    P.box("oak_light", -w / 2, w / 2, y, y + h, 0, .045, skip="k")
    P.box(one, -w / 2 + .02, w / 2 - .02, y + .02, y + h * .62, .045, .046, only="f")
    P.box(two, -w / 2 + .02, w / 2 - .02, y + h * .62, y + h - .02, .045, .046, only="f")
    P.box("charcoal", -w / 2 + .3, w * .12, y + h * .60, y + h * .64, .046, .047, only="f")
    P.shape("paper", [(w * .22 + .2 * math.cos(k * math.pi / 7), y + h * .72 + .2 * math.sin(k * math.pi / 7)) for k in range(14)], lambda a, b: (a, b, .0475))


@part("flats_shelf_show", "flats", mount="wall", tint=("wood",))
def shelf_show(P, wood="walnut", w=1.2, h=2.6):
    """Tall open shelves with pots, bowls and a few books: for a lobby."""
    R = rng("show")
    P.solid(-w / 2, w / 2, 0, h, 0, .34)
    for x in (-w / 2, w / 2 - .03):
        P.box(wood, x, x + .03, 0, h, 0, .34, skip="k")
    P.box(shade(wood, .7), -w / 2 + .03, w / 2 - .03, .0, h, .0, .012, only="f")
    ys = [.02, .42, .84, 1.26, 1.68, 2.10, h - .03]
    for y in ys:
        P.box(wood, -w / 2 + .03, w / 2 - .03, y, y + .03, .012, .34, skip="k")
    for i, y in enumerate(ys[:-1]):
        y += .03
        a, b = -w / 2 + .06, w / 2 - .06
        for part_ in range(2):
            x0, x1 = (a, 0) if part_ == 0 else (.03, b)
            k = R.random()
            if k < .42:
                P.books(x0 + .02, x1 - .06, y, .06, .26, .27, ("show", i, part_), .8)
            elif k < .85:
                c = R.choice(("terracotta", "porcelain", "charcoal", "sage", "limestone", "mustard/plain"))
                r, H = R.uniform(.08, .12), R.uniform(.12, .30)
                P.lathe(c, [(r * .55, 0), (r, H * .35), (r * .9, H * .6), (r * .4, H * .88), (r * .5, H)], (x0 + x1) / 2 - .08, y, .17, n=9)
                P.lathe(R.choice(("porcelain", "sage", "terracotta")), [(.03, 0), (.11, .06), (.12, .07)], (x0 + x1) / 2 + .14, y, .19, n=9)
            else:
                P.box("oak_light", x0 + .10, x0 + .34, y, y + .24, .10, .12)
                P.box(R.choice(("sage", "mustard/plain", "slate_blue")), x0 + .12, x0 + .32, y + .02, y + .22, .12, .1215, only="f")


# ---- bicycles --------------------------------------------------------------------------------------

def _wheel(P, x, y, z, r, spokes=True):
    P.lathe("rubber", [(r - .035, -.016), (r, -.012), (r, .012), (r - .035, .016)], x, y, z, "x", 14)
    P.lathe("aluminium", [(r - .037, .015), (r - .055, .012), (r - .055, -.012), (r - .037, -.015)], x, y, z, "x", 14) if P.near else None
    P.lathe("aluminium", [(r - .055, -.012), (r - .055, .012)], x, y, z, "x", 14) if P.near else None
    if spokes and P.near:
        for k in range(7):
            a = math.pi * k / 7
            c, s = math.cos(a) * (r - .04), math.sin(a) * (r - .04)
            P.tube("steel", [(x, y - s, z - c), (x, y + s, z + c)], .0022, 3, caps=False)
    P.cyl("steel", x - .035, y, z, .02, .07, 6, axis="x")


def _bike(P, c, step=False, basket=False, bags=False, lean=0):
    """A bicycle along z, its front wheel at -z."""
    r, h = .345, .345
    with P.at(rz=lean):
        for z in (-.52, .52):
            _wheel(P, 0, h, z, r)
        b, s, t, q = (0, .28, .10), (0, .80, .24), (0, .84, -.34), (0, .74, -.37)       # crank, seat, head top and bottom
        if step:
            P.tube(c, [t, (0, .52, -.14), (0, .36, .02), b], .019, 5)
            P.tube(c, [q, (0, .44, -.12), (0, .30, .04)], .017, 5)
        else:
            P.tube(c, [t, s], .017, 5, caps=False)
            P.tube(c, [q, b], .020, 5, caps=False)
        P.tube(c, [b, (0, .90, .265)], .017, 5, caps=False)
        P.tube(c, [q, t, (0, .92, -.32)], .020, 5)
        for x in (-.045, .045):
            P.tube(c, [(x * .5, .72, -.38), (x, .64, -.41), (x, h, -.52)], .012, 4)
            P.tube(c, [(x * .3, .28, .12), (x, h, .52), (x * .4, .80, .25)], .009, 4)
        P.tube("black", [(-.27, .97, -.20), (-.24, .99, -.33), (0, .97, -.36), (.24, .99, -.33), (.27, .97, -.20)], .012, 5)
        P.bev("black", -.07, .07, .90, .95, .12, .38, .025, "tv")
        P.lathe("steel", [(.085, -.004), (.085, .004), (0, .004)], .05, .28, .10, "x", 10, caps="0")
        for k, x in ((1, .10), (-1, -.10)):
            P.tube("black", [(x * .6, .28, .10), (x, .28 - k * .12, .10 + k * .10), (x * 1.6, .28 - k * .12, .10 + k * .10)], .010, 4)
        if P.near:
            P.tube("black", [(.060, .362, .10), (.052, .385, .52)], .004, 3)
            P.tube("black", [(.060, .198, .10), (.052, .31, .52)], .004, 3)
        if basket:
            P.box("bronze", -.17, .17, .76, .78, -.66, -.42)
            for z in (-.66, -.42):
                P.box("bronze", -.18, .18, .78, .98, z - .004, z + .004)
            for x in (-.18, .18):
                P.box("bronze", x - .004, x + .004, .78, .98, -.66, -.42)
        if bags:
            P.box("steel", -.06, .06, .70, .715, .28, .72)
            for x in (-.13, .13):
                P.bev("navy", x - .055, x + .055, .38, .70, .36, .64, .03, "tvb")
        else:
            P.tube("black", [(0, .60, .86), (0, .72, .74), (0, .74, .55)], .014, 4) if P.near else None


@part("flats_bicycle", "flats", tint=("frame",))
@part("flats_bicycle_step", "flats", tint=("frame",), step=True, basket=True)
@part("flats_bicycle_bags", "flats", tint=("frame",), bags=True)
def bicycle(P, frame="teal/plain", step=False, basket=False, bags=False):
    """A bicycle on its stand, seen from the side it leans to."""
    P.solid(-.24, .24, 0, 1.0, -.86, .86)
    P.tube("steel", [(-.03, .27, .20), (-.19, .01, .27)], .010, 4)
    _bike(P, frame, step, basket, bags, 4)


CYCLES = ((178, 62, 50), (52, 96, 128), (226, 186, 72), (88, 122, 92), (232, 230, 222), (62, 64, 70), (206, 122, 66), (120, 164, 176))


@part("flats_bike_rack", "flats", mount="wall", key=1)
@part("flats_bike_rack_b", "flats", mount="wall", key=2)
def bike_rack(P, key=1, w=1.92):
    """Rack on two levels for eight bicycles, some places empty: the lower trays stand on the floor, the upper ones on posts."""
    R = rng("rack", key)
    P.solid(-w / 2, w / 2, 0, 2.0, .02, 1.85)
    for x in (-w / 2 + .03, w / 2 - .03):
        P.box("charcoal", x - .03, x + .03, 0, 1.42, .22, .28)
        P.box("charcoal", x - .03, x + .03, 0, .06, .05, 1.5)
        P.box("charcoal", x - .03, x + .03, 1.36, 1.42, .05, 1.75)
        P.box("charcoal", x - .03, x + .03, .06, 1.36, 1.38, 1.44) if x < 0 or key == 2 else None
    P.box("charcoal", -w / 2, w / 2, 1.28, 1.34, .22, .28)
    for tier, y in ((0, .06), (1, 1.40)):
        for i in range(4):
            x = -w / 2 + .24 + i * .48
            P.box("sign_yellow" if tier else "steel", x - .045, x + .045, y, y + .03, .06, 1.72)
            P.box("steel", x - .05, x - .04, y + .03, y + .09, .06, 1.72) if P.near else None
            P.box("steel", x + .04, x + .05, y + .03, y + .09, .06, 1.72) if P.near else None
            if tier:
                P.box("sign_yellow", x - .02, x + .02, y - .02, y + .02, 1.72, 1.86)
            if R.random() < .16:
                continue
            k = R.random()
            with P.at(x, y + .03, .92, ry=0 if (i + tier) % 2 else 180, s=(1, .90 if tier else 1, 1)):
                _bike(P, R.choice(CYCLES), k > .7, k > .8, k < .16)


@part("flats_repair_stand", "flats", tint=("frame",))
def repair_stand(P, frame="mustard/plain"):
    """A bicycle clamped in a work stand."""
    P.solid(-.45, .45, 0, 1.6, -.86, .86)
    P.cyl("charcoal", 0, 0, .30, .28, .02, 10)
    P.cyl("charcoal", 0, .02, .30, .028, 1.50, 6)
    P.box("charcoal", -.03, .03, 1.22, 1.30, .06, .34)
    P.box("sign_red", -.035, .035, 1.20, 1.32, .0, .08)
    with P.at(0, .42, -.18):
        _bike(P, frame)


# ---- shops, restaurants ----------------------------------------------------------------------------

@part("flats_lantern", "flats", mount="ceiling", tint=("paper",), r=.24, drop=.55)
@part("flats_lantern_big", "flats", mount="ceiling", tint=("paper",), r=.34, drop=.9)
def lantern(P, paper=(240, 214, 160), r=.24, drop=.55):
    """A round paper lantern on its wire, ribs of bamboo, no marks on it."""
    c = kit.col(paper)._replace(kind=kit.LAMP) if not isinstance(paper, kit.Col) else paper._replace(kind=kit.LAMP)
    P.cyl("black", 0, -drop, 0, .004, drop, 4, caps="")
    y = -drop - r * .9
    prof = [(r * math.sin(a), y - r * .88 * math.cos(a)) for a in [math.radians(20 + 140 * k / 6) for k in range(7)]]
    P.lathe(c, prof, n=12)
    for s, e in ((prof[0], -1), (prof[-1], 1)):
        P.lathe("black", [(s[0] + .012, s[1] - .012), (s[0] + .012, s[1] + .012)], n=10)
    P.lamp(0, y, 0, .5, "bulb")


@part("flats_pots", "flats", mount="top")
def pots(P):
    """Two tall steam pots and a stack of bamboo baskets on a ring burner."""
    P.box("stainless", -.62, .62, 0, .10, -.30, .30)
    for x in (-.40, .02):
        P.cyl("black", x, .10, 0, .15, .03, 10)
        P.cyl("stainless", x, .13, 0, .17, .30, 12)
        P.lathe("stainless", [(.18, .43), (.17, .45), (.03, .48), (.03, .50)], x, 0, 0, n=12, caps="1")
        for s in (-1, 1):
            P.tube("stainless", [(x + s * .17, .36, -.05), (x + s * .21, .36, -.05), (x + s * .21, .36, .05), (x + s * .17, .36, .05)], .008, 4)
    for k in range(4):
        P.cyl("oak_light", .42, .10 + .09 * k, 0, .15 - .002 * k, .075, 12)
        P.cyl("oak", .42, .175 + .09 * k, 0, .152, .015, 12)
    P.cyl("oak_light", .42, .46, 0, .152, .03, 12, r1=.12)


@part("flats_bowls", "flats", mount="top")
def bowls(P):
    """Stacks of bowls, a jar of chopsticks, a jar of spoons."""
    for x, z, n, c in ((-.24, -.03, 7, "porcelain"), (-.02, .02, 5, (92, 130, 158)), (.20, -.04, 8, "porcelain")):
        for k in range(n if P.near else 1):
            P.lathe(c, [(.045, .035 * k), (.09, .035 * k + (.05 if P.near else .035 * n))], x, 0, z, n=9, caps="1" if k == n - 1 or not P.near else "")
    P.cyl("terracotta", .38, 0, .02, .045, .13, 8)
    for k in range(8 if P.near else 0):
        a = k * 2.4
        P.box("oak_light", .38 + .02 * math.cos(a) - .004, .38 + .02 * math.cos(a) + .004, .13, .25 + .004 * k, .02 + .02 * math.sin(a) - .004, .02 + .02 * math.sin(a) + .004)


@part("flats_noodles", "flats", mount="top", tint=("bowl",))
def noodle_bowl(P, bowl="porcelain"):
    """A bowl of soup with noodles, chopsticks beside it."""
    P.lathe([bowl, bowl, "mustard/plain", (214, 168, 104)], [(.05, 0), (.10, .075), (.095, .078), (.088, .066), (0, .066)], n=12)
    P.ball("leaf_pale", .03, .072, .02, .018, 5, .5) if P.near else None
    P.box("rose/plain", -.05, -.005, .066, .078, -.03, .01)
    for x in (.14, .155):
        P.box("mahogany", x, x + .007, 0, .008, -.11, .12)


@part("flats_bamboo", "flats", mount="top")
def bamboo(P):
    """Stalks of bamboo in a square pot."""
    R = rng("bamboo")
    P.bev("charcoal", -.07, .07, 0, .13, -.07, .07, .01, "tv")
    for k in range(6):
        x, z, h = R.uniform(-.04, .04), R.uniform(-.04, .04), R.uniform(.30, .55)
        P.cyl("leaf_pale", x, .12, z, .008, h, 5)
        for q in range(3 if P.near else 1):
            y, a = .12 + h * (.55 + .2 * q), R.uniform(0, 6.3)
            d = (math.cos(a), math.sin(a))
            P.poly("leaf", [(x, y, z), (x + d[0] * .08 - d[1] * .015, y + .04, z + d[1] * .08 + d[0] * .015), (x + d[0] * .17, y + .01, z + d[1] * .17), (x + d[0] * .08 + d[1] * .015, y + .04, z + d[1] * .08 - d[0] * .015)], True)


@part("flats_reams", "flats", mount="wall")
def reams(P, w=1.2, h=2.1, d=.42):
    """Wall shelf of paper by the ream, twelve plain colours."""
    R = rng("reams")
    P.solid(-w / 2, w / 2, 0, h, 0, d)
    for x in (-w / 2, 0, w / 2 - .02):
        P.box("white", x, x + .02, 0, h, 0, d, skip="k")
    P.box("pale", -w / 2, w / 2, 0, h, 0, .01, only="f")
    C = [(238, 236, 228), (244, 214, 120), (236, 158, 110), (224, 132, 140), (198, 168, 206), (150, 188, 214), (160, 204, 176), (222, 222, 160), (206, 206, 204), (120, 158, 196), (212, 96, 80), (92, 146, 120)]
    ys = [.08 + .29 * k for k in range(7)]
    for i, y in enumerate(ys):
        P.box("white", -w / 2 + .02, w / 2 - .02, y - .02, y, .01, d, skip="k")
        if i == len(ys) - 1:
            break
        for b in (0, 1):
            x0 = -w / 2 + .05 + b * w / 2
            for c in range(2):
                n = R.randint(1, 4)
                k = C[(i * 4 + b * 2 + c) % 12]
                for q in range(n if P.near else 1):
                    H = .055 if P.near else .055 * n
                    P.box(k, x0 + c * .255, x0 + c * .255 + .235, y + q * .057, y + q * .057 + H, .08, d - .05 - .01 * (q % 2), skip="kb")
                    P.box("paper", x0 + c * .255 + .02, x0 + c * .255 + .215, y + q * .057 + .012, y + q * .057 + .040, d - .05 - .01 * (q % 2), d - .0485 - .01 * (q % 2), only="f") if P.near else None


@part("flats_spinner", "flats", tint=("metal",))
def spinner(P, metal="charcoal", h=1.70):
    """A turning stand of cards, plain pictures on them."""
    R = rng("cards")
    P.solid(-.27, .27, 0, h, -.27, .27)
    P.cyl(metal, 0, 0, 0, .25, .03, 10)
    P.cyl(metal, 0, .03, 0, .02, h - .03, 6)
    for a in (0, 90, 180, 270):
        with P.at(ry=a):
            P.box(metal, -.23, .23, .42, h - .06, .15, .156)
            for i in range(3):
                for j in range(6):
                    x, y = -.22 + .15 * i, .44 + .20 * j
                    c = R.choice(("cream/plain", "rose/plain", "teal/plain", "mustard/plain", "sage", "white", "slate_blue", "terracotta"))
                    P.poly(c, [(x, y, .175), (x + .13, y, .175), (x + .13, y + .17, .160), (x, y + .17, .160)])
                    if P.near:
                        P.box(R.choice(("paper", "red/plain", "leaf", "navy")), x + .03, x + .10, y + .05, y + .11, .1695, .1735, only="f")
                        P.box(metal, x - .005, x + .135, y - .01, y + .03, .176, .182, skip="k")


@part("flats_pens", "flats", tint=("body",))
def pens(P, body="offwhite", w=1.2, h=1.35):
    """Low stand of pens, pads and scissors, both sides."""
    P.solid(-w / 2, w / 2, 0, h, -.36, .36)
    P.box("charcoal", -w / 2, w / 2, 0, .10, -.33, .33)
    P.box(body, -w / 2, w / 2, .10, h, -.02, .02)
    for a in (0, 180):
        with P.at(ry=a):
            R = rng("pens", a)
            for y, z in ((.12, .34), (.42, .30), (.72, .26)):
                P.box(body, -w / 2, w / 2, y - .02, y, .02, z)
                P.box(body, -w / 2, w / 2, y, y + .05, z - .015, z)
            for k in range(7):                                  # pads and books
                x = -w / 2 + .03 + k * .165
                P.box(R.choice(("red/plain", "navy/plain", "mustard/plain", "sage", "black", "teal/plain")), x, x + .145, .12, .12 + R.uniform(.06, .20), .06, .31, skip="b")
            for k in range(5):                                  # boxes
                x = -w / 2 + .03 + k * .235
                P.box(R.choice(("offwhite", "cream/plain", "slate_blue", "terracotta")), x, x + .20, .42, .42 + R.uniform(.08, .20), .06, .27, skip="b")
            for k in range(8 if P.near else 4):                      # pots of pens
                x = -w / 2 + .08 + k * (.15 if P.near else .30)
                c = R.choice(("red/plain", "navy/plain", "leaf", "black", "mustard/plain", "plum/plain"))
                P.box("glass" if P.near else c, x - .045, x + .045, .725, .80, .10, .20, skip="b")
                for q in range(5 if P.near else 0):
                    P.box(c, x - .036 + .016 * q, x - .026 + .016 * q, .73, .87 + .008 * (q % 3), .12 + .012 * q, .13 + .012 * q)
            for k in range(6 if P.near else 0):                      # cards of things on hooks
                x = -w / 2 + .10 + k * .19
                P.box("white", x - .05, x + .05, 1.02, 1.24, .035, .038)
                P.box(R.choice(("red/plain", "steel", "black", "sign_blue")), x - .015, x + .015, 1.05, 1.20, .038, .052)


@part("flats_cabin", "flats", mount="wall", tint=("cloth",))
def cabin(P, cloth="burgundy", w=1.05, d=1.10, h=2.15):
    """Fitting cabin: partitions, a mirror, a stool, hooks, a curtain drawn half back."""
    P.solid(-w / 2, -w / 2 + .04, 0, h, 0, d)
    P.solid(w / 2 - .04, w / 2, 0, h, 0, d)
    for x in (-w / 2, w / 2 - .04):
        P.box("white", x, x + .04, .08, h, 0, d)
    P.box("mirror", -.24, .24, .35, 1.85, .006, .012, only="f")
    P.box("oak_light", -.26, .26, .33, 1.87, 0, .006, skip="k")
    P.cyl("oak_light", w / 2 - .25, .42, .28, .16, .04, 9)
    for a in (40, 160, 280):
        P.leg("black", (w / 2 - .25 + .10 * math.cos(math.radians(a)), .42, .28 + .10 * math.sin(math.radians(a))), (w / 2 - .25 + .15 * math.cos(math.radians(a)), 0, .28 + .15 * math.sin(math.radians(a))), .010)
    P.tube("brass", [(-w / 2 + .04, h - .06, d - .05), (w / 2 - .04, h - .06, d - .05)], .012, 6)
    n = 10 if P.near else 4
    for i in range(n):
        a, b = -w / 2 + .05 + .50 * i / n, -w / 2 + .05 + .50 * (i + 1) / n
        z = lambda k: d - .05 + (.035 if k % 2 else -.035)
        P.poly(cloth, [(a, .12, z(i)), (b, .12, z(i + 1)), (b, h - .07, z(i + 1)), (a, h - .07, z(i))], True)


@part("flats_shoes", "flats", mount="wall", tint=("wood",))
def shoe_wall(P, wood="oak_light", w=1.5, h=2.0):
    """Wall shelves with shoes in pairs over a row of plain boxes."""
    R = rng("shoes")
    P.solid(-w / 2, w / 2, 0, h, 0, .36)
    P.box(wood, -w / 2, w / 2, 0, h, 0, .02, skip="k")
    for k in range(3):
        for i in range(6):
            x = -w / 2 + .01 + i * .247
            P.box(R.choice(("offwhite", "charcoal", "terracotta", "pale", "cream/plain")), x, x + .235, .01 + .125 * k, .125 + .125 * k, .02, .33, skip="kb")
    for y in (.62, .95, 1.28, 1.61):
        P.box(wood, -w / 2, w / 2, y - .025, y, .02, .32, skip="k")
        for i in range(4):
            c = R.choice(("black", "tan", "white", "navy/plain", "red/plain", "leather", "sage"))
            for s in (-1, 1):
                x = -w / 2 + .20 + i * .365 + s * .055
                P.box("offwhite" if c != "white" else "tan", x - .04, x + .04, y, y + .018, .06, .31)
                P.bev(c, x - .038, x + .038, y + .018, y + .062, .06, .30, .018, "t")
                P.bev(c, x - .036, x + .036, y + .06, y + .12, .06, .15, .015, "t")


@part("flats_menu", "flats", mount="wall", tint=("ground",))
def menu(P, ground="charcoal", w=2.4, h=.8, y=2.1):
    """A dark board behind a counter with rows of small pictures and lines instead of words."""
    R = rng("menu")
    P.box("oak", -w / 2, w / 2, y, y + h, 0, .03, skip="k")
    P.box(ground, -w / 2 + .03, w / 2 - .03, y + .03, y + h - .03, .03, .032, only="f")
    for i in range(4):
        x = -w / 2 + .10 + i * .57
        for j in range(3):
            q = y + .10 + .21 * j
            P.shape(R.choice(("mustard/plain", "terracotta", "cream/plain", "leaf_pale")), arc(x + .07, q + .06, .055, 0, 330, 9), lambda a, b: (a, b, .0335))
            P.box("offwhite", x + .17, x + .17 + R.uniform(.12, .26), q + .07, q + .085, .032, .0335, only="f")
            P.box("pale", x + .17, x + .17 + R.uniform(.08, .18), q + .03, q + .042, .032, .0335, only="f")


# ---- to play, to train, to wait --------------------------------------------------------------------

@part("flats_pool", "flats", tint=("cloth", "wood"))
def pool_table(P, cloth=(54, 104, 92), wood="walnut", w=2.54, d=1.42):
    """Pool table, eight foot, a rack of balls, two cues lying across a corner."""
    P.solid(-w / 2, w / 2, 0, .82, -d / 2, d / 2)
    for x in (-w / 2 + .28, w / 2 - .28):
        for z in (-d / 2 + .24, d / 2 - .24):
            P.leg(wood, (x, .62, z), (x, 0, z), .085, .06)
    P.bev(shade(wood, .85), -w / 2 + .08, w / 2 - .08, .50, .70, -d / 2 + .08, d / 2 - .08, .02, "bv")
    P.box(cloth, -w / 2 + .11, w / 2 - .11, .74, .765, -d / 2 + .11, d / 2 - .11, only="t")
    for s in (-1, 1):
        z = sorted((s * d / 2, s * (d / 2 - .13)))
        P.bev(wood, -w / 2, w / 2, .68, .82, *z, .014, "tv")
        P.box(cloth, -w / 2 + .20, -.07, .765, .805, *sorted((s * (d / 2 - .13), s * (d / 2 - .175))), skip="b")
        P.box(cloth, .07, w / 2 - .20, .765, .805, *sorted((s * (d / 2 - .13), s * (d / 2 - .175))), skip="b")
        x = sorted((s * w / 2, s * (w / 2 - .13)))
        P.bev(wood, *x, .68, .82, -d / 2 + .13, d / 2 - .13, .014, "tv")
        P.box(cloth, *sorted((s * (w / 2 - .13), s * (w / 2 - .175))), .765, .805, -d / 2 + .20, d / 2 - .20, skip="b")
        for x_ in (-w / 2 + .155, 0, w / 2 - .155):
            P.lathe("black", [(.062, 0), (.0, 0)], x_, .8062 if x_ else .8062, s * (d / 2 - .155 + (.03 if not x_ else 0)), n=9)
    B = ("sign_yellow", "sign_blue", "sign_red", "plum/plain", "orange/plain", "leaf", "burgundy/plain", "black", "sign_yellow", "sign_blue", "sign_red", "plum/plain", "orange/plain", "leaf", "burgundy/plain")
    k = 0
    for row in range(5):
        for j in range(row + 1):
            P.ball(B[k], .55 + row * .050, .793, (j - row / 2) * .058, .0285, 6) if P.near or k % 3 == 0 else None
            k += 1
    P.ball("porcelain", -.62, .793, .05, .0285, 6)
    P.tube("oak_light", [(-1.15, .835, -.52), (.25, .80, -.22)], [.014, .006], 5)
    P.tube("oak_light", [(.95, .835, .60), (-.40, .80, .32)], [.014, .006], 5)


@part("flats_cues", "flats", mount="wall", tint=("wood",))
def cues(P, wood="walnut"):
    """Rack of cues on the wall."""
    P.box(wood, -.38, .38, .58, .66, 0, .07, skip="k")
    P.box(wood, -.38, .38, 1.60, 1.66, 0, .05, skip="k")
    for i in range(5):
        P.tube(["oak_light", "maple"][i % 2], [(-.28 + .14 * i, .66, .04), (-.28 + .14 * i, 2.08, .035)], [.014, .006], 5)
    for i in range(6):
        P.ball(("sign_red", "sign_yellow", "sign_blue", "black", "leaf", "orange/plain")[i], -.24 + .095 * i, 1.70, .035, .0285, 6)


@part("flats_bars", "flats", mount="wall", tint=("wood",))
def wall_bars(P, wood="beech", w=.92, h=2.5):
    """Ladder of wooden bars on a wall."""
    P.solid(-w / 2, w / 2, 0, 2.0, 0, .16)
    for x in (-w / 2, w / 2 - .035):
        P.box(wood, x, x + .035, .02, h, .0, .12)
    for k in range(14):
        P.tube(wood, [(-w / 2 + .03, .16 + k * .165, .09), (w / 2 - .03, .16 + k * .165, .09)], .016, 5)


@part("flats_towels", "flats", mount="wall", tint=("towel",))
def towels(P, towel="white/fabric", wood="oak_light", w=1.1, h=1.7):
    """Open shelf of rolled towels over a basket for used ones."""
    P.solid(-w / 2, w / 2, 0, h, 0, .40)
    for x in (-w / 2, w / 2 - .03):
        P.box(wood, x, x + .03, 0, h, 0, .40, skip="k")
    P.box(shade(wood, .8), -w / 2, w / 2, 0, h, 0, .01, only="f")
    for y in (.60, .92, 1.24, h - .03):
        P.box(wood, -w / 2 + .03, w / 2 - .03, y, y + .03, .01, .40, skip="k")
    for y in (.63, .95, 1.27):
        for r in range(2):
            n = 7 - r
            for i in range(n):
                x = -w / 2 + .11 + r * .066 + i * .135
                P.cyl(towel, x, y + .062 + r * .112, .05, .062, .32, 8 if P.near else 5, axis="z")
    P.box("rush", -w / 2 + .10, w / 2 - .10, .0, .46, .05, .39)
    P.bev(towel, -w / 2 + .14, w / 2 - .14, .44, .54, .09, .35, .05, "tv")


@part("flats_ring", "flats", mount="ceiling", tint=("metal",), r=.90, drop=1.1)
@part("flats_ring_small", "flats", mount="ceiling", tint=("metal",), r=.55, drop=.9)
def ring_lamp(P, metal="brass", r=.90, drop=1.1):
    """A plain hoop of light on three wires."""
    n = 24 if P.near else 12
    P.lathe([metal, metal, metal], [(r - .03, -drop), (r - .03, -drop + .07), (r, -drop + .07), (r, -drop)], n=n)
    P.lathe(lit("bulb"), [(r - .03, -drop), (r, -drop)][::-1], n=n)
    for a in (30, 150, 270):
        c, s = r * math.cos(math.radians(a)), r * math.sin(math.radians(a))
        P.tube("black", [(c * .98, -drop + .07, s * .98), (0, -.03, 0)], .003, 3, caps=False)
    P.cyl(metal, 0, -.035, 0, .06, .035, 8)
    for a in (0, 120, 240):
        P.lamp(r * .7 * math.cos(math.radians(a)), -drop - .02, r * .7 * math.sin(math.radians(a)), .7, "bulb")


@part("flats_kiosk", "flats", tint=("body",))
def kiosk(P, body="white"):
    """A screen on a post for visitors to sign in at."""
    P.solid(-.18, .18, 0, 1.2, -.16, .16)
    P.box("charcoal", -.18, .18, 0, .02, -.16, .16)
    P.box(body, -.035, .035, .02, 1.02, -.03, .02)
    with P.at(0, 1.02, 0, rx=-35):
        P.bev(body, -.13, .13, 0, .20, -.02, .012, .008, "tv")
        P.box("screen", -.115, .115, .015, .185, .012, .0132, only="f")


@part("flats_mats", "flats", tint=("mat",))
def mats(P, mat="teal/plain"):
    """Three exercise mats side by side, a roller and a ball."""
    for x in (-.8, 0, .8):
        P.box(mat, x - .31, x + .31, 0, .012, -.9, .9)
    P.cyl("charcoal", -.18, .09, .5, .075, .45, 9, axis="x")
    P.ball("slate_blue", .82, .30, -.45, .29, 10)


@part("flats_seat_window", "flats", mount="wall", tint=("cloth",))
def window_seat(P, cloth="sage", wood="white", w=1.5):
    """A box under a window with a pad on it and two cushions."""
    P.solid(-w / 2, w / 2, 0, .46, 0, .5)
    P.box(wood, -w / 2, w / 2, 0, .38, 0, .46, skip="k")
    for k in (-1, 1):
        P.panel(wood, *sorted((k * .03, k * (w / 2 - .05))), .07, .33, .46, rim=.05) if P.near else None
    P.cushion(cloth, -w / 2 + .01, w / 2 - .01, .38, .46, .01, .49, .025, .01)


@part("flats_string", "flats", mount="wall")
def string_lights(P, w=2.4, y=2.05, n=11):
    """A string of small lamps along a wall."""
    pts = [(-w / 2 + w * k / (n - 1), y - .10 * math.sin(math.pi * (k % 5) / 4.0) if k % 5 else y, .02) for k in range(n)]
    P.tube("black", pts, .003, 3, caps=False)
    for x, h, z in pts:
        P.ball("bulb", x, h - .025, z, .016, 5)
    P.lamp(0, y - .05, .15, .25, "bulb")


@part("flats_bottle_rack", "flats", mount="top")
def cups(P):
    """Paper cups in three towers, lids, a jar of stirrers, sugar."""
    for i, (x, h) in enumerate(((-.22, .26), (-.12, .20), (-.02, .30))):
        P.cyl(("cream/plain", "white", "terracotta")[i], x, 0, 0, .042, h, 8, r1=.040)
    P.cyl("white", .10, 0, .02, .045, .09, 8)
    P.box("oak_light", .18, .32, 0, .08, -.06, .08)
    for k in range(4):
        P.box(("rose/plain", "white", "sage")[k % 3], .19 + .032 * k, .215 + .032 * k, .08, .11, -.05, .07)


parts = kit.family(__name__)
