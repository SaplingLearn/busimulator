"""What only the large halls of residence need (dorms_east.py): table football, a low glass screen beside the gates, a sofa, an easy
chair and a chair of the hall at 91 Bay State Road. Drawn like the parts in kit/ (see kit/_draw.py); every name starts with dorm_. Sizes ESTIMATE from ordinary furniture."""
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


@part("dorm_sofa", "dorms", tint=("body", "cushion"))
def sofa(P, body="beige", cushion="navy", w=2.1):
    """A low square sofa for three: cloth sides and back, thick loose cushions of another colour."""
    a = w / 2
    P.solid(-a, a, 0, .74, -.44, .44)
    P.box(body, -a, a, .05, .28, -.44, .42)
    P.box(body, -a, a, .28, .72, -.44, -.30, skip="b")
    for s in (-1, 1):
        P.box(body, *sorted((s * a, s * (a - .13))), .28, .60, -.30, .42, skip="bk")
    n, k = 3, a - .135
    for i in range(n):
        x0, x1 = -k + 2 * k * i / n, -k + 2 * k * (i + 1) / n
        P.seat((x0 + x1) / 2, .44, .1)
        P.box(cushion, x0 + .006, x1 - .006, .28, .44, -.14, .44, skip="b")
        P.box(cushion, x0 + .012, x1 - .012, .42, .80, -.30, -.13, skip="bk")


@part("dorm_soft_chair", "dorms", tint=("cloth",))
def soft_chair(P, cloth="blue", w=.62):
    """An easy chair in one piece, a thick bent cushion without legs."""
    P.solid(-w / 2, w / 2, 0, .82, -.42, .42)
    P.seat(0, .42, .12)
    P.ext(cloth, [(-.38, .02), (.38, .02), (.43, .16), (.41, .36), (.30, .43), (.02, .40), (-.12, .47), (-.20, .78), (-.29, .86), (-.39, .82), (-.42, .60)], -w / 2, w / 2, axis="x")


@part("dorm_chair_arc", "dorms", tint=("cloth",))
def chair_arc(P, cloth="plum", frame="oak_light", back="black"):
    """A chair of four oak legs under a black bow that is back and arms in one."""
    P.solid(-.27, .27, 0, .78, -.27, .26)
    P.seat(0, .465, .03)
    P.box(cloth, -.23, .23, .425, .47, -.21, .24)
    for x in (-.22, .22):
        P.leg(frame, (x * 1.1, 0, .23), (x, .64, .16), .014, .018)
        P.leg(frame, (x * 1.1, 0, -.25), (x * .92, .66, -.17), .014, .018)
    pts = [(-.265, .16), (-.262, -.08), (-.17, -.235), (.17, -.235), (.262, -.08), (.265, .16)]
    top = [.665, .70, .775, .775, .70, .665]
    for i in range(5):
        (x0, z0), (x1, z1), h0, h1 = pts[i], pts[i + 1], top[i], top[i + 1]
        P.poly(back, [(x1, .63, z1), (x0, .63, z0), (x0, h0, z0), (x1, h1, z1)], two=True)


parts = kit.family(__name__)
