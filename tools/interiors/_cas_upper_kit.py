"""What _cas_upper.py furnishes with: parts of its own, and the small helpers that put things in front of a board, along a wall or into an office.
All of it ESTIMATE in size; the kinds (navy chair with a buff tablet, black shell on a round foot, benches with a rail) are READ or SEEN in
refs/survey/cas-inside.md. No word or picture here belongs to anybody."""
import math

from ._materials import M

NAVY, BLACK, SHELL = "#2c3a58", "#2b2c2f", "#4b5866"
GREEN, SLATE, WHITE = "#3c6350", "#2e3331", "#f1f1ec"
MATERIALS = {
    "cas_upper_board_tint": M((60, 99, 80), gloss=0.1), "cas_upper_buff": M((203, 176, 134), "wood", gloss=0.15), "cas_upper_line": M((58, 56, 56), gloss=0.2),
    "cas_upper_blue": M((118, 148, 176), "plaster"), "cas_upper_buff_wall": M((221, 205, 174), "plaster"), "cas_upper_green_wall": M((196, 208, 190), "plaster"),
    "cas_upper_rust_wall": M((196, 140, 112), "plaster"), "cas_upper_night": M((42, 52, 84), "plaster"), "cas_upper_stripe": M((118, 122, 128), "carpet"),
    "cas_upper_sand": M((178, 162, 130), "carpet"), "cas_upper_sea": M((82, 108, 140), "carpet"), "cas_upper_pale": M((150, 154, 158), "carpet"),
    "cas_upper_rust": M((138, 82, 62), "carpet"), "cas_upper_moss": M((96, 108, 88), "carpet"), "cas_upper_blind": M((170, 172, 170), "fabric"),
    "cas_upper_curtain": M((134, 136, 138), "fabric"), "cas_upper_chalk": M((232, 230, 218)), "cas_upper_yellow": M((232, 208, 118)), "cas_upper_pen": M((44, 66, 120)),
    "cas_upper_pen_red": M((170, 52, 48)), "cas_upper_sky": M((22, 30, 58), gloss=0.2), "cas_upper_star": M((238, 236, 220)), "cas_upper_ink": M((54, 58, 66)),
    "cas_upper_ring": M((208, 168, 112)), "cas_upper_ember": M((196, 96, 60)), "cas_upper_ice": M((150, 190, 206)), "cas_upper_top": M((140, 144, 146), gloss=0.25),
}


# ---- parts ------------------------------------------------------------------------------------------------------------

def parts(K):
    p = K.part("cas_upper_chair_tablet", tags="class chair")             # a seat and a back of plastic on a steel frame, a buff board on its right arm, a basket
    p.tint("fabric_tint")
    for x in (-0.21, 0.21):
        p.rod("steel", (x, 0.43, 0.19), (x, 0, 0.23), 0.012, 4), p.rod("steel", (x, 0.43, -0.17), (x, 0, -0.24), 0.012, 4)
    p.chamfer_box("fabric_tint", -0.22, 0.43, -0.21, 0.22, 0.46, 0.22, 0.014)
    with p.at(0, 0.46, -0.21, rx=-11):
        for x in (-0.17, 0.17):
            p.rod("steel", (x, -0.03, -0.01), (x, 0.3, -0.01), 0.01, 3)
        p.chamfer_box("fabric_tint", -0.22, 0.13, -0.008, 0.22, 0.39, 0.016, 0.01)
    p.rod("steel", (-0.23, 0.44, -0.12), (-0.26, 0.66, 0.02), 0.011, 4)
    p.slab("cas_upper_buff", [(-0.33, 0.665), (0.10, 0.665), (0.10, 0.685), (-0.33, 0.685)], 0.10, 0.37), p.slab("cas_upper_buff", [(-0.33, 0.665), (-0.19, 0.665), (-0.19, 0.685), (-0.33, 0.685)], -0.14, 0.10)
    p.sheet("steel_dark", (-0.19, 0.17, 0.18), (0.19, 0.17, 0.18), (0.19, 0.17, -0.18), (-0.19, 0.17, -0.18))
    f = p.far
    f.box("fabric_tint", -0.22, 0.42, -0.21, 0.22, 0.46, 0.22, "-y")
    f.sheet("fabric_tint", (-0.22, 0.58, -0.24), (0.22, 0.58, -0.24), (0.22, 0.85, -0.29), (-0.22, 0.85, -0.29))
    f.quad("cas_upper_buff", (-0.33, 0.685, 0.37), (0.10, 0.685, 0.37), (0.10, 0.685, 0.06), (-0.33, 0.685, 0.06))
    for x in (-0.21, 0.21):
        f.quad("steel", (x - 0.012, 0, 0), (x + 0.012, 0, 0), (x + 0.012, 0.42, 0), (x - 0.012, 0.42, 0)), f.quad("steel", (x + 0.012, 0, -0.01), (x - 0.012, 0, -0.01), (x - 0.012, 0.42, -0.01), (x + 0.012, 0.42, -0.01))
    p.solid(-0.31, -0.29, 0.25, 0.36, 0.86)

    p = K.part("cas_upper_chair_wheels", tags="class chair")             # a shell on a round foot with castors, a tablet on an arm that turns
    p.tint("fabric_tint")
    p.cyl("plastic_black", 0, 0, 0.055, 0.10, 0.27, 0.20, n=10)
    for k in range(5):
        a = math.radians(72 * k + 18)
        p.box("steel_dark", 0.22 * math.cos(a) - 0.02, 0, 0.22 * math.sin(a) - 0.02, 0.22 * math.cos(a) + 0.02, 0.055, 0.22 * math.sin(a) + 0.02)
    p.cyl("steel", 0, 0, 0.10, 0.42, 0.028, n=5, caps=False)
    p.chamfer_box("fabric_tint", -0.24, 0.42, -0.22, 0.24, 0.47, 0.23, 0.02)
    with p.at(0, 0.47, -0.21, rx=-10):
        p.chamfer_box("fabric_tint", -0.23, 0.02, -0.018, 0.23, 0.40, 0.014, 0.012)
    for s in (-1, 1):
        p.box("fabric_tint", s * 0.255 - 0.018, 0.45, -0.18, s * 0.255 + 0.018, 0.63, 0.10)
    p.rod("steel_dark", (-0.27, 0.60, 0.06), (-0.22, 0.69, 0.20), 0.014, 4)
    p.slab("plastic_grey", [(-0.30, 0.69), (0.16, 0.69), (0.16, 0.705), (-0.30, 0.705)], 0.14, 0.42)
    f = p.far
    f.cyl("plastic_black", 0, 0, 0.0, 0.09, 0.25, 0.22, n=6)
    f.box("fabric_tint", -0.25, 0.40, -0.22, 0.25, 0.47, 0.23), f.box("fabric_tint", -0.23, 0.47, -0.29, 0.23, 0.87, -0.24, "-y")
    f.quad("plastic_grey", (-0.30, 0.705, 0.42), (0.16, 0.705, 0.42), (0.16, 0.705, 0.14), (-0.30, 0.705, 0.14))
    p.solid(-0.30, -0.30, 0.28, 0.40, 0.88)

    for name, w in (("cas_upper_board", 3.6), ("cas_upper_board_small", 2.4)):          # a clean board in an aluminium frame, with its tray: green, black or white
        p, h = K.part(name, "wall", tags="class board"), w / 2
        p.tint("cas_upper_board_tint")
        for q in (p, p.far):
            q.quad("cas_upper_board_tint", (-h, 0.90, 0.02), (h, 0.90, 0.02), (h, 2.12, 0.02), (-h, 2.12, 0.02))
            q.box("aluminium", -h - 0.04, 2.12, 0, h + 0.04, 2.16, 0.035, "-z"), q.box("aluminium", -h - 0.04, 0.84, 0, h + 0.04, 0.90, 0.035, "-z")
            for s in (-1, 1):
                q.box("aluminium", *sorted((s * h, s * (h + 0.04)))[:1], 0.90, 0, sorted((s * h, s * (h + 0.04)))[1], 2.12, 0.035, "-z-y+y")
        p.box("aluminium", -h, 0.84, 0.035, h, 0.852, 0.10, "-z")
        for k in range(1, round(w / 1.2)):
            x = -h + 1.2 * k
            p.quad("aluminium", (x - 0.006, 0.90, 0.021), (x + 0.006, 0.90, 0.021), (x + 0.006, 2.12, 0.021), (x - 0.006, 2.12, 0.021))
        for x, m in ((-0.5, "paper"), (-0.38, "cas_upper_yellow"), (0.35, "cas_upper_ink")):
            p.box(m, x, 0.852, 0.055, x + (0.13 if m == "cas_upper_ink" else 0.07), 0.865 if m != "cas_upper_ink" else 0.885, 0.085, "-y")

    p = K.part("cas_upper_stripes", tags="rug")                          # 2.0 x 1.6 of woven stripes: the carpet under them shows between
    z, n = -0.8, 0
    for gap, w, m in ((0.05, 0.16, "sea"), (0.03, 0.05, "sand"), (0.17, 0.09, "pale"), (0.06, 0.24, "sea"), (0.03, 0.04, "sand"), (0.12, 0.13, "sand"), (0.05, 0.06, "sea"), (0.14, 0.05, "pale")):
        z += gap
        for q in (p, p.far):
            q.quad("cas_upper_" + m, (-1.0, 0.005, z + w), (1.0, 0.005, z + w), (1.0, 0.005, z), (-1.0, 0.005, z))
        z += w

    p = K.part("cas_upper_cooler", "wall", tags="air")                   # an air conditioner in the lowest row of a window
    p.box("plastic_white", -0.33, 0.01, -0.10, 0.33, 0.40, 0.20, "-z")
    for k in range(6):
        p.box("plastic_grey", -0.30, 0.05 + 0.035 * k, 0.20, 0.17, 0.066 + 0.035 * k, 0.203, "-z")
    p.box("plastic_grey", -0.30, 0.29, 0.20, 0.30, 0.37, 0.212, "-z"), p.box("plastic_black", 0.20, 0.06, 0.20, 0.29, 0.24, 0.204, "-z")
    for s in (-1, 1):
        p.box("plastic_grey", *((-0.98, 0.01, -0.10, -0.33) if s < 0 else (0.33, 0.01, -0.10, 0.98)), 0.40, -0.07, "-z")
    p.far.box("plastic_white", -0.33, 0.01, -0.10, 0.33, 0.40, 0.20, "-z")

    p = K.part("cas_upper_bench", tags="lab table")                      # a fixed bench for two on either side, 2.4 x 0.95, a rail with its riders along the middle
    for x0, x1 in ((-1.12, -0.72), (0.72, 1.12)):
        p.box("cas_upper_buff", x0, 0.08, -0.38, x1, 0.86, 0.38, "+y"), p.box("plastic_black", x0 + 0.03, 0, -0.34, x1 - 0.03, 0.08, 0.34, "+y")
        for s in (-1, 1):
            for y in (0.34, 0.60):
                p.box("steel_dark", x0 + 0.02, y, s * 0.38 if s > 0 else -0.383, x1 - 0.02, y + 0.008, 0.383 if s > 0 else -0.38, "-z" if s > 0 else "+z")
    p.box("cas_upper_buff", -0.72, 0.30, -0.03, 0.72, 0.86, 0.03, "+y-x+x")
    p.chamfer_box("cas_upper_top", -1.2, 0.86, -0.475, 1.2, 0.90, 0.475, 0.008)
    p.box("plastic_black", -0.95, 0.90, -0.035, 0.55, 0.945, 0.035)
    for x, r, m in ((-0.82, 0.0, "steel_dark"), (-0.35, 0.06, "glass"), (0.02, 0.045, "cas_upper_ice"), (0.42, 0.0, "paper")):
        p.rod("steel", (x, 0.945, 0), (x, 1.12, 0), 0.008, 4)
        if r:
            p.sheet("cas_upper_ice", *[(x, 1.16 + r * math.sin(math.radians(a)), r * math.cos(math.radians(a))) for a in (45, 135, 225, 315)])
            p.rod("plastic_black", (x, 1.10, 0), (x, 1.10 + 0.005, 0), r * 0.5, 6)
        elif m == "paper":
            p.box(m, x - 0.004, 1.08, -0.08, x + 0.004, 1.26, 0.08)
        else:
            p.box(m, x - 0.09, 1.11, -0.04, x + 0.07, 1.20, 0.04), p.box("cas_upper_yellow", x + 0.07, 1.14, -0.012, x + 0.072, 1.165, 0.012, "-x")
    p.box("plastic_grey", 0.80, 0.90, -0.10, 1.02, 0.98, 0.10)
    f = p.far
    f.box("cas_upper_buff", -1.1, 0, -0.36, 1.1, 0.86, 0.36, "+y"), f.box("cas_upper_top", -1.2, 0.86, -0.475, 1.2, 0.90, 0.475), f.box("plastic_black", -0.95, 0.90, -0.035, 0.55, 1.0, 0.035, "-y")
    p.solid(-1.2, -0.475, 1.2, 0.475, 0.92)

    p = K.part("cas_upper_telescope", tags="lab telescope")              # a refractor on a wooden tripod, its tube up to a window; looks to +z
    for a in (90, 210, 330):
        x, z = math.cos(math.radians(a)), math.sin(math.radians(a))
        p.rod("cas_upper_buff", (0.42 * x, 0, 0.42 * z), (0.05 * x, 1.05, 0.05 * z), 0.02, 4)
    p.cyl("steel_dark", 0, 0, 1.02, 1.18, 0.05, n=6)
    with p.at(0, 1.24, 0, rx=-28):
        P2 = lambda t, r, m: p.rod(m, (0, 0, t[0]), (0, 0, t[1]), r, 8, True)
        P2((-0.42, 0.50), 0.05, "paint_tint"), P2((0.50, 0.66), 0.064, "steel_dark"), P2((-0.58, -0.42), 0.026, "brass"), P2((-0.30, 0.02), 0.03, "steel_dark")
        p.rod("steel_dark", (0.07, 0.05, -0.30), (0.07, 0.05, -0.02), 0.014, 5, True)
    p.tint("paint_tint")
    f = p.far
    for a in (90, 210, 330):
        x, z = math.cos(math.radians(a)), math.sin(math.radians(a))
        f.rod("cas_upper_buff", (0.42 * x, 0, 0.42 * z), (0.05 * x, 1.05, 0.05 * z), 0.02, 3)
    with f.at(0, 1.24, 0, rx=-28):
        f.rod("paint_tint", (0, 0, -0.45), (0, 0, 0.66), 0.055, 5, True)
    p.solid(-0.36, -0.28, 0.36, 0.42, 1.5)

    p = K.part("cas_upper_rack", "wall", tags="store shelf")             # a tall shelf with globes, tubes of brass, boxes: 1.25 wide
    for x in (-0.60, 0.60):
        for z in (0.03, 0.44):
            p.box("steel_dark", x - 0.02, 0, z - 0.02, x + 0.02, 2.25, z + 0.02)
    for k, y in enumerate((0.12, 0.62, 1.12, 1.62, 2.10)):
        p.box("steel", -0.62, y, 0.01, 0.62, y + 0.025, 0.46)
        p.far.box("steel", -0.62, y, 0.01, 0.62, y + 0.025, 0.46)
        y += 0.025
        globe = lambda x, r, sea, n=8: (p.cyl("walnut", x, 0.24, y, y + 0.03, r * 0.55, n=6), p.lathe(sea, x, 0.24, [(0.02, y + 0.04), (r * 0.72, y + 0.04 + r * 0.3), (r, y + 0.04 + r), (r * 0.72, y + 0.04 + r * 1.7), (0.02, y + 0.04 + r * 2)], n),
                                        p.far.box(sea, x - r * 0.8, y + 0.03, 0.24 - r * 0.8, x + r * 0.8, y + r * 1.9, 0.24 + r * 0.8, "-y-z"))
        box = lambda x0, x1, h, m: (p.box(m, x0, y, 0.08, x1, y + h, 0.40, "-y"), p.far.box(m, x0, y, 0.08, x1, y + h, 0.40, "-y-z"))
        if k == 0:
            box(-0.52, -0.05, 0.34, "walnut"), box(0.05, 0.50, 0.28, "cas_upper_buff")
        elif k == 1:
            globe(-0.36, 0.17, "cas_upper_ice"), globe(0.10, 0.14, "cas_upper_ring"), box(0.34, 0.54, 0.22, "steel_dark")
        elif k == 2:
            p.rod("brass", (-0.50, y + 0.07, 0.24), (0.12, y + 0.07, 0.24), 0.045, 7, True), p.rod("brass", (0.12, y + 0.07, 0.24), (0.26, y + 0.07, 0.24), 0.03, 6, True), globe(0.44, 0.11, "cas_upper_sky")
            p.rod("brass", (-0.40, y + 0.16, 0.16), (0.02, y + 0.16, 0.16), 0.03, 6, True)
        elif k == 3:
            box(-0.54, -0.22, 0.20, "cas_upper_pen"), globe(0.02, 0.15, "cas_upper_ember"), box(0.26, 0.52, 0.30, "cas_upper_buff")
    p.solid(-0.62, 0, 0.62, 0.47, 2.25)

    p = K.part("cas_upper_showcase", "wall", tags="class case")              # a shallow showcase on the wall: small models and stones behind glass
    p.box("cas_upper_buff", -0.9, 0.85, 0, 0.9, 0.91, 0.28, "-z"), p.box("cas_upper_buff", -0.9, 1.95, 0, 0.9, 2.0, 0.28, "-z")
    for s in (-1, 1):
        p.box("cas_upper_buff", s * 0.9 - (0.04 if s > 0 else 0), 0.91, 0, s * 0.9 + (0.04 if s < 0 else 0), 1.95, 0.28, "-z-y+y")
    p.quad("cas_upper_star", (-0.86, 0.91, 0.01), (0.86, 0.91, 0.01), (0.86, 1.95, 0.01), (-0.86, 1.95, 0.01))
    p.box("glass", -0.86, 1.42, 0.02, 0.86, 1.43, 0.24)
    for k, (x, y, w, h, m) in enumerate(((-0.62, 0.91, 0.20, 0.16, "cas_upper_ember"), (-0.25, 0.91, 0.14, 0.24, "brass"), (0.12, 0.91, 0.26, 0.10, "cas_upper_ink"), (0.58, 0.91, 0.18, 0.18, "cas_upper_ice"),
                                         (-0.55, 1.43, 0.26, 0.20, "cas_upper_ring"), (-0.1, 1.43, 0.12, 0.28, "walnut"), (0.35, 1.43, 0.3, 0.12, "cas_upper_pen"))):
        p.cyl(m, x, 0.13, y, y + h, w / 2, w / 2 * (0.3 if k % 2 else 0.75), n=5 + k % 3)
        p.quad("paper", (x - 0.06, y + 0.002, 0.25), (x + 0.06, y + 0.002, 0.25), (x + 0.06, y + 0.03, 0.235), (x - 0.06, y + 0.03, 0.235))
    p.quad("glass", (-0.86, 0.91, 0.27), (0.86, 0.91, 0.27), (0.86, 1.95, 0.27), (-0.86, 1.95, 0.27))
    p.far.box("cas_upper_buff", -0.9, 0.85, 0, 0.9, 2.0, 0.28, "-z+z"), p.far.quad("cas_upper_star", (-0.9, 0.85, 0.28), (0.9, 0.85, 0.28), (0.9, 2.0, 0.28), (-0.9, 2.0, 0.28))
    p.solid(-0.9, 0, 0.9, 0.28, 2.0, 0.85)

    def sheet(name, w, h, y=0.95):
        q = K.part(name, "wall", tags="picture")
        for o in (q, q.far):
            o.box("plastic_black", -w / 2 - 0.02, y - 0.02, 0, w / 2 + 0.02, y + h + 0.02, 0.014, "-z"), o.quad("cas_upper_sky", (-w / 2, y, 0.016), (w / 2, y, 0.016), (w / 2, y + h, 0.016), (-w / 2, y + h, 0.016))
        return q, y + h / 2

    def disc(q, m, x, y, r, z=0.018, n=8, ry=None):
        q.poly(m, [(x + r * math.cos(2 * math.pi * k / n), y + (ry or r) * math.sin(2 * math.pi * k / n), z) for k in range(n)])
    p, c = sheet("cas_upper_print_sky", 1.1, 1.1)                        # a chart of the sky: circles, lines between stars that nobody named
    for r in (0.5, 0.33, 0.16):
        for k in range(20):
            a, b = 2 * math.pi * k / 20, 2 * math.pi * (k + 1) / 20
            for o in (p, p.far)[: 2 if r == 0.5 else 1]:
                o.quad("cas_upper_ice", *[(q * math.cos(t), c + q * math.sin(t), 0.018) for q, t in ((r - 0.005, a), (r, a), (r, b), (r - 0.005, b))])
    last = None
    for k in range(26):
        a, r = 2.399 * k, 0.09 * math.sqrt(k + 0.4)
        x, y = r * math.cos(a), c + r * math.sin(a)
        disc(p, "cas_upper_star", x, y, 0.006 + 0.007 * ((k * 7) % 5 == 0), 0.0195, 4)
        if last and k % 4:
            stroke(p, "cas_upper_ring", last, (x, y), 0.0188, 0.004)
        last = (x, y)
    p, c = sheet("cas_upper_print_spiral", 1.4, 0.95)                    # two arms of stars round a bright middle
    disc(p, "cas_upper_ring", 0, c, 0.15, 0.0172, 9, 0.09), disc(p, "cas_upper_star", 0, c, 0.07, 0.019, 7, 0.045), disc(p.far, "cas_upper_ring", 0, c, 0.3, 0.018, 7, 0.16)
    for s in (0, math.pi):
        for k in range(15):
            a, r = s + 0.30 * k, 0.12 + 0.034 * k
            disc(p, ("cas_upper_ice", "cas_upper_star", "cas_upper_ring")[k % 3], r * math.cos(a), c + 0.58 * r * math.sin(a), 0.032 - 0.0013 * k, 0.018, 5)
    p, c = sheet("cas_upper_print_worlds", 1.9, 0.6, 1.25)               # eight worlds in a row and the edge of their sun
    p.poly("cas_upper_ring", [(-0.95, c - 0.27, 0.018), (-0.82, c - 0.16, 0.018), (-0.77, c, 0.018), (-0.82, c + 0.16, 0.018), (-0.95, c + 0.27, 0.018)])
    for q in (p, p.far):
        for x, r, m in ((-0.64, 0.025, "ink"), (-0.52, 0.045, "sand"), (-0.37, 0.05, "pen"), (-0.23, 0.035, "ember"), (0.02, 0.17, "ring"), (0.36, 0.13, "sand"), (0.63, 0.08, "ice"), (0.82, 0.075, "pen")):
            disc(q, "cas_upper_" + m, x, c, r, 0.018, 9 if q is p else 6)
    stroke(p, "cas_upper_ring", (0.15, c - 0.06), (0.57, c + 0.06), 0.0195, 0.018)


def stroke(m, mat, a, b, z, t=0.012):
    """A line from a to b on a wall seen from +z."""
    dx, dy = b[0] - a[0], b[1] - a[1]
    L = math.hypot(dx, dy) or 1
    x, y = -dy / L * t / 2, dx / L * t / 2
    m.quad(mat, (a[0] - x, a[1] - y, z), (b[0] - x, b[1] - y, z), (b[0] + x, b[1] + y, z), (a[0] + x, a[1] + y, z))


# ---- what is on a board ------------------------------------------------------------------------------------------------

def figure(m, what, x, y, s, a="cas_upper_chalk", b="cas_upper_yellow", z=0.024):
    """A small drawing on a board, x, y its middle, s half its size."""
    L = lambda c, *p, t=0.013: [stroke(m, c, (x + s * p[i], y + s * p[i + 1]), (x + s * p[i + 2], y + s * p[i + 3]), z, t) for i in range(0, len(p) - 3, 2)]
    ring = lambda c, cx, cy, r, n=12, q=1.0: L(c, *[w for k in range(n + 1) for w in (cx + r * math.cos(2 * math.pi * k / n), cy + q * r * math.sin(2 * math.pi * k / n))])
    if what == "curve":
        L(a, -1, 0.9, -1, -0.8, 1, -0.8), L(b, *[w for k in range(9) for w in (-0.95 + 0.23 * k, -0.7 + 1.5 * (k / 8) ** 2)]), L(a, -0.9, -0.3, 0.9, 0.5, t=0.008)
    elif what == "waves":
        L(a, -1, 0, 1, 0, t=0.008), L(b, *[w for k in range(17) for w in (-1 + k / 8, 0.6 * math.sin(k * 0.9))]), L(a, *[w for k in range(17) for w in (-1 + k / 8, 0.3 * math.sin(k * 1.8))], t=0.008)
    elif what == "triangle":
        L(a, -0.9, -0.7, 0.9, -0.7, 0.4, 0.8, -0.9, -0.7), L(b, 0.4, 0.8, 0.4, -0.7), L(a, 0.28, -0.7, 0.28, -0.58, 0.4, -0.58, t=0.008), ring(b, 0.1, -0.25, 0.43)
    elif what == "tree":
        L(a, 0, 0.9, -0.6, 0.3, -0.9, -0.3), L(a, 0, 0.9, 0.6, 0.3, 0.9, -0.3), L(a, -0.6, 0.3, -0.3, -0.3), L(a, 0.6, 0.3, 0.3, -0.3), L(b, 0.3, -0.3, 0.1, -0.85), L(b, 0.3, -0.3, 0.5, -0.85)
    elif what == "rings":
        for cx, cy in ((-0.5, 0.1), (0.37, 0.1)):
            ring(a, cx, cy, 0.5, 6), ring(a, cx, cy, 0.38, 6)
        L(b, 0.85, 0.35, 1.2, 0.6), L(b, -0.95, -0.15, -1.25, -0.45)
    elif what == "orbit":
        ring(a, 0, 0, 1.0, 18, 0.55), ring(b, 0.45, 0, 0.12, 8), L(b, 0.45, 0, -0.6, 0.44), L(b, 0.45, 0, -0.9, 0.24), L(a, -1.1, 0, 1.1, 0, t=0.007)
    elif what == "line":                                  # a line of time with its marks
        L(a, -1.6, 0, 1.6, 0), L(a, 1.45, 0.1, 1.6, 0, 1.45, -0.1)
        for k, w in enumerate((-1.3, -0.7, -0.35, 0.3, 0.9)):
            L(b if k % 2 else a, w, -0.15, w, 0.15 + 0.2 * (k % 3))
    elif what == "bars":
        L(a, -1, 0.9, -1, -0.8, 1, -0.8)
        for k, h in enumerate((0.5, 0.9, 1.3, 0.8, 0.4)):
            L(b, -0.8 + 0.35 * k, -0.8, -0.8 + 0.35 * k, -0.8 + h, -0.55 + 0.35 * k, -0.8 + h, -0.55 + 0.35 * k, -0.8)
    elif what == "blobs":                                 # a cloud of thoughts round one in the middle
        ring(b, 0, 0, 0.42, 12, 0.6)
        for k in range(5):
            t = 2 * math.pi * k / 5 + 0.3
            c, e = math.cos(t), math.sin(t)
            L(a, 0.42 * c, 0.26 * e, 0.8 * c, 0.6 * e), ring(a, 1.05 * c, 0.8 * e, 0.26, 9, 0.6)
    elif what == "vectors":
        for c, p in ((a, (-0.8, -0.7, 0.3, 0.8)), (a, (-0.8, -0.7, 0.9, -0.2)), (b, (0.3, 0.8, 0.9, -0.2))):
            L(c, *p)
            t = math.atan2(p[3] - p[1], p[2] - p[0])
            for q in (2.6, -2.6):
                L(c, p[2], p[3], p[2] + 0.16 * math.cos(t + q), p[3] + 0.16 * math.sin(t + q))
    elif what == "text":                                  # lines of a hand too far off to be read
        for k in range(5):
            w, c = -1.3, 0.75 - 0.36 * k
            for i in range(7 - (k * 3) % 4):
                e = w + 0.16 + 0.07 * ((i * 5 + k * 3) % 4)
                L(a, w, c, (w + e) / 2, c + 0.05 * (-1) ** i, e, c - 0.01, t=0.011)
                w = e + 0.09


def write(H, r, wall, at, things, pale=False):
    """things: [(what, x, y)] on the board at `at`: one of figure()'s drawings or words (in capitals)."""
    a, b = ("cas_upper_pen", "cas_upper_pen_red") if pale else ("cas_upper_chalk", "cas_upper_yellow")
    with H.I.on_wall(r, wall, at) as m:
        for what, x, y, *s in things:
            if what.isupper():
                H.I._letters(m, what, x, y, 0.024, 2.0, *(s or (0.08,)), 0.0, mat=b if s else a)
            else:
                figure(m, what, x, y, *(s or (0.34,)), a, b)


# ---- where things go ----------------------------------------------------------------------------------------------------

class Walls:
    """What hangs and stands along the walls, so that nothing comes over anything else."""

    def __init__(self, H):
        self.H, self.taken = H, {}

    def size(self, part):
        x0, x1, y0, y1, z0, z1 = self.H.I.kit.parts[part].box_
        return max(-x0, x1), y0, y1

    def book(self, r, wall, at, half, y0, y1):
        self.taken.setdefault((r.name, self.H.I._on_wall(r, wall, at)[0]), []).append((at - half, at + half, y0, y1))

    def room(self, r, wall, y0, y1, least=0.1):
        """Free stretches between those heights."""
        H = self.H
        e = H.I._on_wall(r, wall, None)[0]
        out = H.free(r, wall, y0, y1, least=0.05)
        for a, b, c, d in self.taken.get((r.name, e), ()):
            if c < y1 and d > y0:
                out = [q for lo, hi in out for q in ((lo, min(hi, a - 0.05)), (max(lo, b + 0.05), hi)) if q[1] - q[0] > least]
        return out

    def put(self, r, part, wall, at, y=0.0, **k):
        half, y0, y1 = self.size(part)
        self.book(r, wall, at, half, y + y0, y + y1)
        return self.H.I.wall_put(r, part, wall, at, y=y, **k)

    def hang(self, r, part, wall, near=None, y=0.0, margin=0.05, lo=-99, hi=99, **k):
        """As near to `near` as there is room. Gives the place, or None."""
        half, y0, y1 = self.size(part)
        best = None
        for a, b in self.room(r, wall, y + y0, y + y1):
            a, b = max(a, lo) + half + margin, min(b, hi) - half - margin
            if b >= a:
                m = (a + b) / 2 if near is None else min(max(near, a), b)
                d = -(b - a) if near is None else abs(m - near)
                if best is None or d < best[0]:
                    best = (d, m)
        if best:
            self.put(r, part, wall, best[1], y, **k)
            return best[1]


class Front:
    """A class room seen from its board: P(d, x) is the place d metres before the wall with the board, x along it (u or v of the plan)."""

    def __init__(self, H, name):
        self.r = r = H.r[name]
        self.wall, (u0, v0, u1, v1) = H.TEACH[name], r.rect
        self.P, self.seat, self.out, self.turn, self.x0, self.x1, self.deep, self.back, self.sides = {
            "left": (lambda d, x: (u0 + d, x), 270, 90, 1, v0, v1, u1 - u0, "right", ("front", "back")),
            "right": (lambda d, x: (u1 - d, x), 90, 270, -1, v0, v1, u1 - u0, "left", ("front", "back")),
            "front": (lambda d, x: (x, v0 + d), 0, 180, -1, u0, u1, v1 - v0, "back", ("left", "right"))}[self.wall]
        self.mid = (self.x0 + self.x1) / 2

    def along(self, d):
        """The plan's u (or v) of d, for things on the side walls."""
        p = self.P(d, 0)
        return p[1] if self.wall == "front" else p[0]


class Office:
    """A room seen from its door: x across it, y from the wall with the door (0) to the one with the windows (D). Turns: 0 looks to the door's wall,
    180 to the windows, 90 to +x, 270 to -x. So one set of furniture serves the avenue's side and the back; `mirror`: the door lies on the other hand."""

    def __init__(self, H, W, name, mirror=False, door="front"):
        self.H, self.walls, self.r, self.mirror = H, W, H.r[name], mirror
        u0, v0, u1, v1 = self.r.rect
        self.W, self.D, self.far = u1 - u0, v1 - v0, door == "back"
        self.rng = H.b.rng(name)
        self.P0 = (u0, v0, u1, v1)

    def P(self, x, y):
        u0, v0, u1, v1 = self.P0
        x = self.W - x if self.mirror else x
        return (u1 - x, v1 - y) if self.far else (u0 + x, v0 + y)

    def rot(self, a):
        return ((-a if self.mirror else a) + (180 if self.far else 0)) % 360

    def put(self, part, x, y, a=0, h=0.0, **k):
        return self.H.I.put(self.r, part, *self.P(x, y), self.rot(a), y=h, **k)

    def on(self, part, x, y, a=0, h=0.74, **k):
        return self.put(part, x, y, a, h, loose=True, **k)

    def name(self, wall):
        """L: x = 0; R: x = W; door, win."""
        if wall in "LR":
            return "left" if (wall == "L") != (self.mirror != self.far) else "right"
        return "front" if (wall == "door") != self.far else "back"

    def at(self, wall, s):
        return self.P(0, s)[1] if wall in "LR" else self.P(s, 0)[0]

    def wall(self, part, wall, s, y=0.0, **k):
        return self.walls.put(self.r, part, self.name(wall), self.at(wall, s), y, **k)

    def hang(self, part, wall, s=None, y=0.0, **k):
        return self.walls.hang(self.r, part, self.name(wall), None if s is None else self.at(wall, s), y, **k)

    def desk(self, x, y, a, part="auto_desk", tint="#a5713f", chair="auto_chair", cloth="#3c4450", back=0.74, side=-0.05):
        """A desk whose front (where one sits) looks to a, with its chair."""
        side = -side if self.mirror else side
        self.put(part, x, y, a, tint=tint)
        t = math.radians(a)
        q = lambda f, s: (x + math.sin(t) * f + math.cos(t) * s, y - math.cos(t) * f + math.sin(t) * s)
        self.put(chair, *q(back, side), a + 180 + self.rng.uniform(-22, 22), tint=cloth)
        return q

    def round(self, x, y, n, part="chair_sled", tint="#4b5866", table="auto_table_round", wood="#c9a36c", q=0.8, start=0.0, far=360.0):
        self.put(table, x, y, tint=wood)
        for k in range(n):
            a = math.radians(start + far * k / n)
            self.put(part, x + q * math.cos(a), y + q * math.sin(a), math.degrees(a) + 270 + self.rng.uniform(-8, 8), tint=tint)
