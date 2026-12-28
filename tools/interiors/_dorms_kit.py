"""What only the large halls of residence need (dorms_east.py): table football, a low glass screen beside the gates, a long
open fire. Drawn like the parts in kit/ (see kit/_draw.py); every name starts with dorm_. Sizes ESTIMATE from ordinary furniture."""
from .kit import _draw as kit
from .kit._draw import part, shade


@part("dorm_foosball", "dorms", tint=("body",))
def foosball(P, body="walnut", w=1.4, d=.76, h=.9):
    """Table football: the box on four legs, eight rods with handles, two teams."""
    P.solid(-w / 2, w / 2, 0, h, -d / 2, d / 2)
    for x in (-w / 2 + .08, w / 2 - .08):
        for z in (-d / 2 + .07, d / 2 - .07):
            P.box("black", x - .05, x + .05, 0, .62, z - .05, z + .05, skip="tb")
    P.box(body, -w / 2, w / 2, .62, .80, -d / 2, d / 2, skip="t")
    P.box((58, 128, 74), -w / 2 + .05, w / 2 - .05, .795, .80, -d / 2 + .05, d / 2 - .05, only="t")
    for z0, z1 in ((-d / 2, -d / 2 + .05), (d / 2 - .05, d / 2)):
        P.box(shade(body, .9), -w / 2, w / 2, .80, h, z0, z1, skip="b")
    for x0, x1 in ((-w / 2, -w / 2 + .05), (w / 2 - .05, w / 2)):
        P.box(shade(body, .9), x0, x1, .80, h, -d / 2 + .05, d / 2 - .05, skip="b")
    if not P.near:
        return
    P.box("paper", -.006, .006, .801, .803, -d / 2 + .05, d / 2 - .05, only="t")
    for i in range(8):
        x = -w / 2 + .13 + (w - .26) * i / 7
        s = 1 if i in (0, 1, 3, 5) else -1
        P.tube("chrome", [(x, .87, -d / 2 - .14), (x, .87, d / 2 + .14)], .007, 5)
        P.box("black", x - .016, x + .016, .854, .886, *((d / 2 + .06, d / 2 + .17) if s > 0 else (-d / 2 - .17, -d / 2 - .06)))
        for k in range((1, 2, 3, 5, 5, 3, 2, 1)[i]):
            n = (1, 2, 3, 5, 5, 3, 2, 1)[i]
            z = (k - (n - 1) / 2) * .11
            P.box((184, 48, 44) if s > 0 else (44, 74, 120), x - .012, x + .012, .815, .90, z - .014, z + .014, skip="b")


@part("dorm_screen", "dorms")
def screen(P, w=1.2, h=1.05):
    """A sheet of glass between two steel posts that closes the way beside the gates."""
    P.solid(-w / 2, w / 2, 0, h, -.04, .04)
    for x in (-w / 2 + .03, w / 2 - .03):
        P.box("stainless", x - .025, x + .025, 0, h, -.025, .025, skip="b")
    P.box("glass", -w / 2 + .06, w / 2 - .06, .1, h - .02, -.006, .006, skip="b")
    P.box("stainless", -w / 2 + .05, w / 2 - .05, h - .03, h, -.02, .02)


@part("dorm_fire_line", "dorms", mount="wall", tint=("board",))
def fire_line(P, board="oak", w=2.8, h=2.5):
    """A long low fire behind glass in a wall of wood."""
    P.solid(-w / 2, w / 2, 0, h, 0, .28)
    y0, y1 = .55, .95
    a = w / 2 - .4
    P.box(board, -w / 2, w / 2, 0, y0, 0, .28, skip="kb")
    P.box(board, -w / 2, w / 2, y1, h, 0, .28, skip="kb")
    for s in (-1, 1):
        P.box(board, *sorted((s * w / 2, s * a)), y0, y1, 0, .28, skip="ktb")
    P.box("black", -a, a, y0, y1, .02, .05, only="f")
    P.box("black", -a, a, y0, y0 + .03, .05, .27, skip="kb")
    P.box("stainless", -a - .02, a + .02, y1, y1 + .03, .28, .29, skip="k"), P.box("stainless", -a - .02, a + .02, y0 - .03, y0, .28, .29, skip="k")
    n = 14 if P.near else 5
    for i in range(n):
        x = -a + .1 + (2 * a - .2) * (i + .5) / n
        P.box("flame", x - .05, x + .05, y0 + .03, y0 + .13 + .06 * (i * 7 % 3), .12, .16, skip="b")
    if P.near:
        for i in range(1, 7):                                # joints of the boards
            x = -w / 2 + w * i / 7
            for p, q in ((0, y0 - .03), (y1 + .03, h)):
                P.box(shade(board, .72), x - .004, x + .004, p, q, .28, .2815, only="f")


parts = kit.family(__name__)
