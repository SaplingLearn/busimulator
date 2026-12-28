"""What a supermarket has by the dozen, in few triangles: aisles of shelves, open coolers, crates of fruit, checkouts.

For large rooms that are mostly seen from the street or across a hall (tools/interiors/_west_rooms.py). Goods are plain
blocks of colour: no words, no labels.
"""
from ._draw import family, lit, part, rng, shade

GOODS = ((196, 74, 58), (226, 178, 72), (74, 122, 150), (232, 226, 208), (108, 148, 84), (206, 128, 66), (150, 90, 120), (92, 104, 112), (238, 206, 160), (60, 104, 88))
FRUIT = ((196, 52, 44), (232, 150, 44), (236, 206, 74), (122, 168, 66), (74, 124, 58), (150, 60, 90), (212, 96, 48), (170, 192, 96))


def _row(P, key, x0, x1, y, z0, z1, most, n):
    """Goods on one shelf, in n blocks of their own colour and height; seen from the front and above."""
    R, x = rng("west_shop", *key), x0
    for k in range(n):
        w = (x1 - x0) / n * R.uniform(.8, 1.2) if k < n - 1 else x1 - x
        P.box(GOODS[R.randrange(len(GOODS))], x + .008, x + w - .008, y, y + most * R.uniform(.62, .98), z0, z1, only="ft")
        x += w


@part("fw_aisle", "west_shop", tint=("metal",), note="Free-standing shelves 2.4 m long, stocked on both sides, to be set end to end.")
def aisle(P, metal="pale", w=2.4, h=1.75, d=.45):
    P.solid(-w / 2, w / 2, 0, h, -d, d)
    ys = (.14, .54, .92, 1.30) if P.near else (.14, .92)
    for a in (0, 180):
        with P.at(ry=a):
            P.box(shade(metal, .55), -w / 2, w / 2, 0, .14, 0, d, only="ft")
            P.box(shade(metal, .85), -w / 2, w / 2, .14, h, 0, .02, only="f")
            for i, y in enumerate(ys):
                if i:
                    P.box(metal, -w / 2, w / 2, y - .03, y, .02, d - .06, only="fb" if P.near else "f")
                _row(P, (a, i), -w / 2, w / 2, y, .02, d - .10, (ys[i + 1] if i + 1 < len(ys) else h) - y - .07, 6 if P.near else 3)
    P.box(metal, -w / 2, w / 2, 0, h, -d + .02, d - .02, only="lr")
    P.box(metal, -w / 2, w / 2, h - .02, h, -.03, .03, only="t")


@part("fw_cooler", "west_shop", tint=("body",), note="Open cooler of 2.4 m along a wall: milk, juice, greens, lit from above.")
def cooler(P, body="white", w=2.4, h=2.05, d=.85):
    P.solid(-w / 2, w / 2, 0, h, 0, d)
    P.box(body, -w / 2, w / 2, 0, h, 0, d, only="lr")
    P.box(body, -w / 2, w / 2, 0, .42, 0, d, only="ft")
    P.box("black", -w / 2, w / 2, 0, .09, 0, d + .001, only="f")
    P.box(shade("white", .92), -w / 2, w / 2, .42, h - .2, 0, .06, only="f")
    P.box(body, -w / 2, w / 2, h - .2, h, 0, d - .12, only="ftb")
    P.box(lit((226, 236, 240)), -w / 2 + .05, w / 2 - .05, h - .212, h - .204, .2, d - .16, only="fb")
    ys = (.42, .84, 1.18, 1.52)
    for i, y in enumerate(ys if P.near else ys[::2]):
        if i:
            P.box("pale", -w / 2, w / 2, y - .025, y, .06, d - .22, only="fb" if P.near else "f")
        _row(P, ("cooler", i), -w / 2 + .02, w / 2 - .02, y, .06, d - (.12 if not i else .26), .27 if P.near else .5, 7 if P.near else 3)
    P.lamp(0, 1.5, d + .15, .45, "tube")


@part("fw_crates", "west_shop", tint=("wood",), note="A sloping stand with eight crates of fruit, 2.0 m long.")
def crates(P, wood="oak_light", w=2.0, d=1.0):
    P.solid(-w / 2, w / 2, 0, .95, -d / 2, d / 2)
    P.box(wood, -w / 2, w / 2, 0, .52, -d / 2, d / 2, skip="tb")
    lo, hi = .56, .94                                       # the front edge and the back edge
    P.poly(wood, [(-w / 2, .52, d / 2), (-w / 2, lo, d / 2), (-w / 2, hi, -d / 2), (-w / 2, .52, -d / 2)])
    P.poly(wood, [(w / 2, .52, d / 2), (w / 2, lo, d / 2), (w / 2, hi, -d / 2), (w / 2, .52, -d / 2)][::-1])
    P.box(wood, -w / 2, w / 2, .52, lo, -d / 2, d / 2, only="f")
    P.box(wood, -w / 2, w / 2, .52, hi, -d / 2, d / 2, only="k")
    y = lambda z: lo + (hi - lo) * (d / 2 - z) / d
    P.poly(shade(wood, .7), [(-w / 2, y(d / 2), d / 2), (w / 2, y(d / 2), d / 2), (w / 2, y(-d / 2), -d / 2), (-w / 2, y(-d / 2), -d / 2)])
    n, m = 4, 2
    for i in range(n):
        for j in range(m):
            c = FRUIT[(i * 3 + j * 5) % 8]
            x0, x1 = -w / 2 + w * i / n + .03, -w / 2 + w * (i + 1) / n - .03
            z0, z1 = -d / 2 + d * j / m + .03, -d / 2 + d * (j + 1) / m - .03
            if P.near:                                       # heaps: rows of low pyramids
                for k in range(2):
                    for q in range(2):
                        a, b, e, f = x0 + (x1 - x0) * k / 2, x0 + (x1 - x0) * (k + 1) / 2, z0 + (z1 - z0) * q / 2, z0 + (z1 - z0) * (q + 1) / 2
                        t = ((a + b) / 2, y((e + f) / 2) + .13, (e + f) / 2)
                        r = [(a, y(f) + .01, f), (b, y(f) + .01, f), (b, y(e) + .01, e), (a, y(e) + .01, e)]
                        for s in range(4):
                            P.poly(shade(c, (1.0, .9, .8, .95)[s]), [r[s], r[(s + 1) % 4], t])
            else:
                P.poly(c, [(x0, y(z1) + .06, z1), (x1, y(z1) + .06, z1), (x1, y(z0) + .06, z0), (x0, y(z0) + .06, z0)])


@part("fw_checkout_counter", "west_shop", tint=("front",), note="A supermarket's checkout: belt, till, a place to pack. Whoever serves stands behind it, at -z.")
def checkout(P, front="slate_blue", w=2.6, d=.75, h=.88):
    P.solid(-w / 2, w / 2, 0, h, -d / 2, d / 2)
    P.box(front, -w / 2, w / 2, .1, h - .05, -d / 2, d / 2, skip="tb")
    P.box("black", -w / 2 + .02, w / 2 - .02, 0, .1, -d / 2 + .04, d / 2 - .04, skip="tb")
    P.box("stainless", -w / 2 - .01, w / 2 + .01, h - .05, h, -d / 2 - .01, d / 2 + .01, skip="b")
    P.box("black", -.1, w / 2 - .08, h, h + .006, -d / 2 + .12, d / 2 - .12, only="t")                      # the belt
    P.box("charcoal", -.62, -.24, h, h + .05, -d / 2 + .04, -d / 2 + .34, skip="b")                        # till and screen
    P.box("black", -.60, -.28, h + .12, h + .38, -d / 2 + .20, -d / 2 + .23, skip="")
    P.box("screen", -.58, -.30, h + .14, h + .36, -d / 2 + .1995, -d / 2 + .20, only="k")
    P.box("black", -.46, -.42, h + .05, h + .12, -d / 2 + .20, -d / 2 + .23, skip="tb")
    P.box("stainless", .92, .96, h, 1.75, -d / 2 + .02, -d / 2 + .06, skip="tb")                            # the number of the lane, on a post: a plain lamp
    P.box(lit((250, 238, 200)), .84, 1.04, 1.75, 1.95, -d / 2 - .06, -d / 2 + .14, skip="b")
    if P.near:
        R = rng("belt")
        for k in range(6):
            x, z = .1 + .17 * k, R.uniform(-.1, .12)
            P.box(GOODS[R.randrange(10)], x, x + R.uniform(.07, .13), h + .006, h + R.uniform(.08, .24), z - .05, z + .05, skip="b")


@part("fw_garments", "west_shop", tint=("metal",), note="Cleaned clothes under film on a long rail, 1.9 m, for the back of a dry cleaner's.")
def garments(P, metal="chrome", w=1.9, d=.6):
    P.solid(-w / 2, w / 2, 0, 1.75, -d / 2, d / 2)
    for x in (-w / 2, w / 2 - .03):
        P.box(metal, x, x + .03, 0, 1.80, -.015, .015, skip="tb")
        P.box(metal, x, x + .03, 0, .03, -d / 2, d / 2, skip="b")
    P.box(metal, -w / 2, w / 2, 1.77, 1.80, -.015, .015, skip="lr")
    R, n = rng("garments"), 15 if P.near else 6
    for k in range(n):
        x, l = -w / 2 + .08 + (w - .16) * (k + .5) / n, R.uniform(.75, 1.15)
        c = ((232, 230, 226), (54, 62, 82), (168, 176, 184), (120, 60, 62), (226, 214, 190), (70, 72, 76), (140, 160, 182))[R.randrange(7)]
        P.box(c, x - .028, x + .028, 1.70 - l, 1.68, -.21, .21, skip="b" if l > 1 else "")


parts = family(__name__)
