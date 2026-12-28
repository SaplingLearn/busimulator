"""What the ground floors of the large student halls have (tools/interiors/dorms_west.py): a guard's desk, walls of letter boxes,
long rows of washers and dryers, soft seats, big drum lamps, games. In few triangles: most of it stands there by the dozen.

Seen in published photos, drawn freely (refs/survey/dorms-inside-west.md). No names, no letters, no marks of makers.
"""
import math

from ._draw import family, lit, part, rng, shade


@part("dw_guard_counter", "dorm_hall", tint=("wood", "top"), note="The desk by the gates: high front, two screens. Whoever watches sits at -z.")
def guard(P, wood="maple", top="charcoal", w=2.8, d=.9):
    P.solid(-w / 2, w / 2, 0, 1.12, -d / 2, d / 2)
    P.box("black", -w / 2 + .04, w / 2 - .04, 0, .1, -d / 2 + .04, d / 2 - .05, only="flr")
    P.box(wood, -w / 2, w / 2, .1, 1.08, d / 2 - .06, d / 2, skip="b")
    for s in (-1, 1):
        P.box(wood, s * w / 2 - .03, s * w / 2 + .03, .0, 1.08, -d / 2, d / 2, skip="b")
    P.box(top, -w / 2 - .05, w / 2 + .05, 1.08, 1.12, d / 2 - .34, d / 2 + .05)
    P.box(shade(wood, .8), -w / 2 + .03, w / 2 - .03, .72, .76, -d / 2, d / 2 - .06, skip="klr" if not P.near else "lr")
    if P.near:
        for k in range(1, 4):                               # joints of the panels
            x = -w / 2 + w * k / 4
            P.box(shade(wood, .55), x - .006, x + .006, .1, 1.08, d / 2 - .001, d / 2 + .001, only="f")
    for x in (-.75, .1):
        P.box("black", x - .27, x + .27, .84, 1.18, .02, .05)
        P.box("screen", x - .25, x + .25, .86, 1.16, .0195, .02, only="k")
        P.box("black", x - .04, x + .04, .76, .84, .02, .05, skip="tb")
        P.box("charcoal", x - .2, x + .2, .76, .78, -.28, -.14, skip="b")
    P.box("black", .75, .95, .76, .82, -.2, 0, skip="b")


@part("dw_letterboxes", "dorm_hall", mount="wall", tint=("metal",), cols=8, note="A wall of small locked letter boxes, 2.4 m wide, open lines between them.")
def letterboxes(P, metal="grey", cols=8, w=2.4, h=2.0, y=.35):
    P.box(metal, -w / 2, w / 2, y, h, 0, .16, skip="k")
    P.box(shade(metal, .55), -w / 2, w / 2, y - .1, y, 0, .10, only="fb")
    rows = 9
    for k in range(1, cols):
        x = -w / 2 + w * k / cols
        P.box(shade(metal, .5), x - .007, x + .007, y, h, 0.16, .170, only="f")
    for j in range(1, rows):
        q = y + (h - y) * j / rows
        P.box(shade(metal, .5), -w / 2, w / 2, q - .007, q + .007, 0.16, .170, only="f")
    if P.near:
        for k in range(cols):
            for j in range(rows):
                x, q = -w / 2 + w * (k + .78) / cols, y + (h - y) * (j + .5) / rows
                P.box("brass", x - .014, x + .014, q - .014, q + .014, .16, .174, only="f")
    P.solid(-w / 2, w / 2, y, h, 0, .17)


def _drum_door(P, x, y, r, z, rim="chrome"):
    n = 10 if P.near else 6
    ring = lambda q: [(x + q * math.cos(2 * math.pi * k / n), y + q * math.sin(2 * math.pi * k / n), z) for k in range(n)]
    P.poly(rim, [(a, b, c + .003) for a, b, c in ring(r)])
    P.poly("screen", [(a, b, c + .006) for a, b, c in ring(r * .78)])


@part("dw_washer_front", "dorm_hall", tint=("body",), note="A coin laundry's washer: a round door, a slanting panel.")
def washer(P, body="white", w=.7, d=.78, h=1.02):
    P.solid(-w / 2, w / 2, 0, h + .12, 0, d)
    P.box(body, -w / 2 + .004, w / 2 - .004, .02, h - .16, 0, d, only="flr")
    a, b = -w / 2 + .004, w / 2 - .004
    P.poly(shade(body, .92), [(a, h - .16, d), (b, h - .16, d), (b, h + .02, d - .13), (a, h + .02, d - .13)])
    P.poly(body, [(a, h + .02, d - .13), (b, h + .02, d - .13), (b, h + .02, 0), (a, h + .02, 0)])
    for s, x in ((-1, a), (1, b)):
        q = [(x, h - .16, d), (x, h + .02, d - .13), (x, h + .02, 0), (x, h - .16, 0)]
        P.poly(body, q if s < 0 else q[::-1])
    P.poly("charcoal", [(a + .1, h - .13, d - .02 + .003), (a + .42, h - .13, d - .02 + .003), (a + .42, h - .02, d - .098 + .003), (a + .1, h - .02, d - .098 + .003)])
    _drum_door(P, 0, .46, .235, d)


@part("dw_dryer_stack", "dorm_hall", tint=("body",), note="Two dryers one above the other, each with a big round window.")
def dryers(P, body="white", w=.8, d=.95, h=2.0):
    P.solid(-w / 2, w / 2, 0, h, 0, d)
    P.box(body, -w / 2 + .004, w / 2 - .004, .02, h, 0, d, skip="kb")
    P.box(shade(body, .6), -w / 2 + .004, w / 2 - .004, h / 2 - .06, h / 2 + .06, d, d + .004, only="f")
    P.box("charcoal", .1, .32, h / 2 - .045, h / 2 + .045, d + .004, d + .006, only="f")
    for y in (.5, 1.52):
        _drum_door(P, 0, y, .31, d)


@part("dw_drum", "dorm_hall", mount="ceiling", tint=("shade_",), r=.45, drop=.9, note="A lamp like a flat drum of cloth.")
@part("dw_drum_big", "dorm_hall", mount="ceiling", tint=("shade_",), r=.75, drop=1.05)
@part("dw_drum_small", "dorm_hall", mount="ceiling", tint=("shade_",), r=.30, drop=.75)
def drum(P, shade_="terracotta", r=.45, drop=.9):
    n, h = (16 if P.near else 8), .26 + r * .16
    P.tube("black", [(0, 0, 0), (0, -drop + h, 0)], .006, 3, caps=False)
    P.lathe(shade_, [(r, -drop), (r, -drop + h)], n=n)
    P.lathe(shade(shade_, .8), [(r - .01, -drop + h), (r - .01, -drop)], n=n)
    ring = [(r * .97 * math.cos(2 * math.pi * k / n), -drop + .02, r * .97 * math.sin(2 * math.pi * k / n)) for k in range(n)]
    P.poly(lit((255, 236, 200)), ring)
    P.lamp(0, -drop - .02, 0, .7 + r)


@part("dw_tub_chair", "dorm_hall", tint=("cloth", "seat"), note="A round-backed soft chair on short feet.")
def tub(P, cloth="slate_blue", seat="charcoal", r=.37):
    P.solid(-r, r, 0, .74, -r, r)
    P.box(seat, -.27, .27, .09, .43, -.2, .33, skip="bk")
    n = 7 if P.near else 5
    pts = [(math.radians(200 - 220 * k / n)) for k in range(n + 1)]
    out = [(r * math.cos(a), -r * math.sin(a) * .95) for a in pts]
    inn = [(.27 * math.cos(a), -.27 * math.sin(a) * .95) for a in pts]
    hs = [.60 + .14 * math.sin(math.pi * k / n) for k in range(n + 1)]
    for k in range(n):
        (a, b), (c, e), (p, q), (s, t) = out[k], out[k + 1], inn[k], inn[k + 1]
        P.poly(cloth, [(a, .09, b), (a, hs[k], b), (c, hs[k + 1], e), (c, .09, e)])
        P.poly(cloth, [(p, .40, q), (s, .40, t), (s, hs[k + 1], t), (p, hs[k], q)])
        P.poly(shade(cloth, 1.08), [(a, hs[k], b), (p, hs[k], q), (s, hs[k + 1], t), (c, hs[k + 1], e)])
    for (a, b), (p, q), h, s in ((out[0], inn[0], hs[0], 1), (out[-1], inn[-1], hs[-1], -1)):
        f = [(a, .09, b), (p, .09, q), (p, h, q), (a, h, b)]
        P.poly(cloth, f if s > 0 else f[::-1], True)
    P.box("black", -.22, .22, 0, .09, -.2, .24, only="flrk")


@part("dw_soft_chair", "dorm_hall", tint=("cloth", "wood"), note="Armless soft seat, to be set in rows.")
@part("dw_soft_sofa", "dorm_hall", tint=("cloth", "wood"), w=1.3)
def soft(P, cloth="teal", wood="maple", w=.66):
    P.solid(-w / 2, w / 2, 0, .8, -.36, .36)
    P.box(cloth, -w / 2 + .01, w / 2 - .01, .24, .43, -.24, .36)
    P.box(cloth, -w / 2 + .01, w / 2 - .01, .30, .80, -.36, -.22)
    for x in (-w / 2 + .05, w / 2 - .05):
        for z in (-.3, .3):
            P.box(wood, x - .02, x + .02, 0, .24, z - .02, z + .02, skip="tb")


@part("dw_ring_sofa", "dorm_hall", tint=("cloth", "leg"), note="A round island of seats: one sits with the back to its middle.")
def ring(P, cloth="charcoal", leg="chrome", r=.98):
    P.solid(-.72, .72, 0, .82, -.96, .96)
    P.solid(-.96, .96, 0, .82, -.72, .72)
    n = 16 if P.near else 8
    c = lambda q, k: (q * math.cos(2 * math.pi * k / n), q * math.sin(2 * math.pi * k / n))
    for k in range(n):
        for (q0, y0), (q1, y1), t in (((r - .04, .16), (r, .40), .8), ((r, .40), (r - .03, .45), 1), ((r - .03, .45), (.46, .43), 1), ((.46, .43), (.36, .84), .9), ((.36, .84), (.0, .84), 1)):
            a, b = c(q0, k), c(q0, k + 1)
            e, f = c(q1, k), c(q1, k + 1)
            w = [(b[0], y0, b[1]), (a[0], y0, a[1]), (e[0], y1, e[1])] + ([(f[0], y1, f[1])] if q1 else [])
            P.poly(shade(cloth, t), w)
    for k in range(6):
        x, z = .8 * math.cos(math.pi * k / 3), .8 * math.sin(math.pi * k / 3)
        P.box(leg, x - .02, x + .02, 0, .17, z - .02, z + .02, skip="tb")


@part("dw_pillar", "dorm_hall", tint=("skin", "foot"), h=6.35, r=.42, note="A round pillar in sheets of metal.")
@part("dw_pillar_low", "dorm_hall", tint=("skin", "foot"), h=3.66, r=.36, note="A round pillar with a wooden foot.")
def pillar(P, skin="stainless", foot="charcoal", h=6.35, r=.42):
    n = 16 if P.near else 8
    P.solid(-r * .9, r * .9, 0, h, -r * .9, r * .9)
    P.lathe(foot, [(r + .02, 0), (r + .02, .42)], n=n, caps="1")
    P.lathe(skin, [(r, .42), (r, h)], n=n)
    if P.near:
        for k in range(1, int(h / 1.2) + 1):
            P.lathe(shade(skin, .55), [(r + .003, 1.2 * k), (r + .003, 1.2 * k + .02)], n=n)


@part("dw_glow_panel", "dorm_hall", tint=("frame",), key=1, note="A tall lit panel with a pattern like bark and water: plain shapes, a picture of nothing.")
@part("dw_glow_panel_b", "dorm_hall", tint=("frame",), key=2)
def glow(P, frame="charcoal", key=1, w=1.3, h=3.7):
    P.solid(-w / 2, w / 2, 0, h, -.09, .09)
    P.box(frame, -w / 2, w / 2, 0, .35, -.09, .09, skip="b")
    P.box(frame, -w / 2, w / 2, .35, h, -.07, .07, only="lrt")
    R = rng("glow", key)
    for turn in (0, 180):
        with P.at(ry=turn):
            P.box(lit((240, 226, 190)), -w / 2, w / 2, .35, h, 0, .07, only="f")
            if not P.near:
                continue
            for i in range(9):                               # dark veins that wander upwards
                x, y, d = R.uniform(-.55, .55), .36, R.uniform(.03, .09)
                while y < h - .05:
                    q, e = min(h - .02, y + R.uniform(.35, .7)), max(-.58, min(.58, x + R.uniform(-.16, .16)))
                    f = d * R.uniform(.5, 1.4)
                    c = ((62, 52, 40), (128, 104, 66), (92, 98, 88))[i % 3]
                    P.poly(c, [(x - d / 2, y, .073 + i * .0004), (x + d / 2, y, .073 + i * .0004), (e + f / 2, q, .073 + i * .0004), (e - f / 2, q, .073 + i * .0004)])
                    x, y, d = e, q, f


@part("dw_pool", "dorm_hall", tint=("cloth", "wood"), note="A pool table.")
def pool(P, cloth="forest", wood="walnut", w=2.5, d=1.4):
    P.solid(-w / 2, w / 2, 0, .86, -d / 2, d / 2)
    P.box(wood, -w / 2, w / 2, .52, .84, -d / 2, d / 2, skip="t")
    P.box(cloth, -w / 2 + .12, w / 2 - .12, .78, .80, -d / 2 + .12, d / 2 - .12, only="t")
    for x0, x1, z0, z1 in ((-w / 2, w / 2, -d / 2, -d / 2 + .12), (-w / 2, w / 2, d / 2 - .12, d / 2), (-w / 2, -w / 2 + .12, -d / 2 + .12, d / 2 - .12), (w / 2 - .12, w / 2, -d / 2 + .12, d / 2 - .12)):
        P.box(shade(wood, 1.15), x0, x1, .80, .86, z0, z1, skip="b")
    for x in (-w / 2 + .2, w / 2 - .2):
        for z in (-d / 2 + .2, d / 2 - .2):
            P.box(wood, x - .07, x + .07, 0, .52, z - .07, z + .07, skip="tb")
    if P.near:
        for x in (-w / 2 + .09, 0, w / 2 - .09):
            for z in (-d / 2 + .09, d / 2 - .09):
                P.poly("black", [(x + .055 * math.cos(-math.pi * k / 3), .8615, z + .055 * math.sin(-math.pi * k / 3)) for k in range(6)])
        c = ((206, 44, 38), (236, 190, 50), (40, 70, 160), (236, 120, 40), (30, 110, 70), (240, 238, 230), (30, 30, 32))
        for k in range(7):
            P.ball(c[k], -.7 + .22 * k + .05 * (k % 2), .828, (.3, -.2, .05, -.35, .24, 0, -.1)[k], .028, 5)


@part("dw_foosball", "dorm_hall", tint=("body",), note="Table football.")
def foosball(P, body="navy", w=1.4, d=.76):
    P.solid(-w / 2, w / 2, 0, .92, -d / 2, d / 2)
    P.box(body, -w / 2, w / 2, .60, .90, -d / 2, d / 2, skip="t")
    P.box("forest", -w / 2 + .04, w / 2 - .04, .77, .78, -d / 2 + .04, d / 2 - .04, only="t")
    for a in (-1, 1):
        P.box(shade(body, .8), -w / 2, w / 2, .78, .90, a * (d / 2 - .02) - .02, a * (d / 2 - .02) + .02, only="ftk")
        P.box(shade(body, .8), a * (w / 2 - .02) - .02, a * (w / 2 - .02) + .02, .78, .90, -d / 2 + .04, d / 2 - .04, only="ltr")
        for x in (-w / 2 + .1, w / 2 - .1):
            P.box("black", x - .05, x + .05, 0, .60, a * (d / 2 - .1) - .05, a * (d / 2 - .1) + .05, skip="tb")
    for k in range(8 if P.near else 4):
        x = -w / 2 + w * (k + .5) / (8 if P.near else 4)
        P.box("chrome", x - .008, x + .008, .845, .861, -d / 2 - .22, d / 2 + .22, skip="fk")
        if P.near:
            for z in (-.2, 0, .2):
                P.box(((206, 60, 48), (236, 226, 200))[k % 2], x - .02, x + .02, .79, .89, z - .02, z + .02, skip="b")


@part("dw_carrel_desk", "dorm_hall", tint=("panel", "wood"), note="A place to read alone: a table between low walls.")
def carrel(P, panel="slate_blue", wood="maple", w=1.0, d=.72):
    P.solid(-w / 2, w / 2, 0, 1.3, 0, d)
    P.box(wood, -w / 2 + .03, w / 2 - .03, .71, .74, .03, d - .04, skip="klr")
    P.box(panel, -w / 2, w / 2, .45, 1.3, 0, .03)
    for s in (-1, 1):
        P.box(panel, s * (w / 2 - .015) - .015, s * (w / 2 - .015) + .015, 0, 1.3, .03, d, skip="bk")
    P.box(shade(panel, .7), -w / 2 + .03, w / 2 - .03, 1.05, 1.08, .03, .26, skip="klr")


@part("dw_bed", "dorm_hall", tint=("cover", "wood"), note="A student's bed, its long side to the wall.")
def bed(P, cover="navy", wood="maple", w=2.05, d=1.0):
    P.solid(-w / 2, w / 2, 0, .9, 0, d)
    for x in (-w / 2, w / 2 - .05):
        P.box(wood, x, x + .05, 0, .95, 0, d, skip="b")
    P.box(wood, -w / 2 + .05, w / 2 - .05, .46, .58, d - .04, d, only="fb")
    P.box("white", -w / 2 + .05, w / 2 - .05, .58, .74, .02, d - .01, only="ft")
    P.box(cover, -w / 2 + .55, w / 2 - .05, .60, .77, .02, d + .005, only="ftl")
    P.box("offwhite", -w / 2 + .1, -w / 2 + .48, .74, .84, .18, d - .2, skip="b")


@part("dw_wardrobe", "dorm_hall", tint=("wood",), note="A plain student's wardrobe with a drawer.")
def wardrobe(P, wood="maple", w=.95, d=.6, h=1.9):
    P.solid(-w / 2, w / 2, 0, h, 0, d)
    P.box(wood, -w / 2, w / 2, 0, h, 0, d, skip="kb")
    for x0, x1, y0, y1 in ((-.004, .004, .42, h - .03), (-w / 2, w / 2, .40, .408)):
        P.box(shade(wood, .5), x0, x1, y0, y1, d, d + .002, only="f")
    for x in (-.06, .06):
        P.box("steel", x - .008, x + .008, 1.0, 1.16, d, d + .02, skip="k")


@part("dw_poster_board", "dorm_hall", mount="wall", tint=("frame", "sheet"), note="A cork board with sheets of paper, no words.")
def board(P, frame="maple", sheet="sign_yellow", w=1.8, h=1.0, y=1.0):
    P.box(frame, -w / 2, w / 2, y, y + h, 0, .025, skip="k")
    P.box((176, 134, 92), -w / 2 + .04, w / 2 - .04, y + .04, y + h - .04, .025, .027, only="f")
    if P.near:
        R = rng("board")
        c = ((240, 238, 230), None, (120, 170, 190), (226, 120, 90), (240, 238, 230), (150, 180, 110), None, (240, 238, 230))
        for k in range(8):
            x, q = -w / 2 + .18 + (w - .36) * ((k % 4) + .5) / 4 + R.uniform(-.05, .05), y + (.30 if k < 4 else .70) * h
            a, b = R.choice(((.10, .14), (.13, .10), (.09, .12))), 0
            P.box(c[k] or sheet, x - a[0], x + a[0], q - a[1], q + a[1], .027, .030, only="f")


parts = family(__name__)
