"""Furniture and machines of the automatic types: shops, garages, workshops, studios, stages, offices.
Generic things of our own drawing, without makers or lettering. Names start with auto_; docs/interiors-kit.md."""
import math

from .._materials import M

MATERIALS = {
    # floors
    "auto_floor_grey": M("#8D8A84", "concrete", 1.0, gloss=0.3), "auto_floor_pale": M("#B4AFA5", "concrete", 1.0, gloss=0.3), "auto_floor_dark": M("#5C6062", "stone", 0.6, 0.12, 0.15),
    "auto_floor_paint": M("#7A3E33", "concrete", 1.0, gloss=0.3), "auto_floor_terrazzo": M("#CFC3AE", "terrazzo", 1.0, 0.3, 0.4), "auto_floor_college": M("#CFC8BA", "terrazzo", 1.0, 0.35, 0.4),
    "auto_floor_black": M("#26272A", "boards", 0.6, 0.04, 0.12), "auto_floor_stand": M("#3B2A22", "boards", 0.12, 0.08, 0.15), "auto_floor_ply": M("#C9A877", "boards", 0.15, 0.05, 0.2),
    "auto_floor_hex": M("#D9D4C6", "tile", 0.06, 0.03, 0.3), "auto_carpet_slate": M("#59646E", "carpet"), "auto_carpet_tile": M("#66727C", "carpet"), "auto_carpet_wine": M("#6E3B34", "carpet"),
    "auto_carpet_moss": M("#6B7355", "carpet"), "auto_carpet_sand": M("#A3957C", "carpet"), "auto_carpet_ink": M("#3D4756", "carpet"), "auto_vinyl_studio": M("#B9B2A2", "tile", 0.305, 0.03, 0.2),
    # walls and ceilings
    "auto_brick": M("#94503E", "brick"), "auto_brick_painted": M("#DED8CA", "brick"), "auto_brick_buff": M("#B49A78", "brick"), "auto_ceiling_open": M("#D9D6CC", "concrete"), "auto_ceiling_dark": M("#34363A", "concrete"),
    "auto_black": M("#1E1F22", "plaster"), "auto_coral": M("#E0674C", "plaster"), "auto_teal": M("#3E7476", "plaster"), "auto_mustard": M("#C49A3A", "plaster"), "auto_navy": M("#2F4260", "plaster"),
    "auto_moss": M("#5E7A5C", "plaster"), "auto_clay": M("#B0694C", "plaster"), "auto_sand": M("#DCCFB4", "plaster"), "auto_mist": M("#C9D2D3", "plaster"), "auto_plum": M("#6B4460", "plaster"),
    "auto_slats": M("#B98A55", "boards", 0.09, 0.14, 0.1), "auto_ply": M("#D9BE93", "wood", gloss=0.1), "auto_coffer": M("#C9A14A", gloss=0.5), "auto_marble": M("#D8CDB8", "stone", 0.9, 0.25, 0.4),
    "auto_tile_sage": M("#A9BBA6", "tile_brick", 0.076, 0.03, 0.4), "auto_tile_rust": M("#B4694A", "tile_brick", 0.076, 0.04, 0.4), "auto_tile_ink": M("#38505C", "tile_brick", 0.076, 0.04, 0.4),
    # things
    "auto_paint_tint": M("#A0A0A0", gloss=0.6), "auto_tyre": M("#242426", gloss=0.05), "auto_pane": M("#25303A", gloss=0.9), "auto_yellow": M("#E3B530", gloss=0.2), "auto_orange": M("#E8792B", gloss=0.35),
    "auto_red": M("#A8322C", gloss=0.35), "auto_machine": M("#6F8078", gloss=0.3), "auto_machine_pale": M("#D5D8D6", gloss=0.35), "auto_line": M("#ECE9E0"), "auto_line_yellow": M("#E0B63A"),
    "auto_sash": M("#3A3F40", gloss=0.25), "auto_sash_green": M("#35423A", gloss=0.25), "auto_clay_grey": M("#A8988A"), "auto_canvas": M("#E9E2D2", "fabric"), "auto_white_matt": M("#EFEDE6", "plaster"),
    "auto_spot_red": M("#FF5A46", glow=1.0), "auto_spot_blue": M("#5A8CFF", glow=1.0), "auto_spot_amber": M("#FFB347", glow=1.0), "auto_screen_lit": M("#4C7FA8", glow=0.7, glow_on="screen", gloss=0.4),
    "auto_drum": M("#2F5D7C", gloss=0.35), "auto_leaf": M("#6A8F4C"), "auto_leaf_dark": M("#3F6A3F"), "auto_petal_tint": M("#C05050"), "auto_wood_tint": M("#A07850", "wood", gloss=0.12),
}


def wheel(p, x, y, z, r, w, rim="steel", n=10):
    """A car's wheel: its axis along z."""
    p.rod("auto_tyre", (x, y, z - w / 2), (x, y, z + w / 2), r, n, True)
    for s in (-1, 1):
        with p.at(x, y, z + s * (w / 2 + 0.004), ry=0 if s > 0 else 180):
            p.poly(rim, [(r * 0.6 * math.cos(2 * math.pi * k / 8), r * 0.6 * math.sin(2 * math.pi * k / 8), 0) for k in range(8)])


def tyre(p, x, y, z, r=0.33, w=0.2, n=9, up=True):
    """A tyre without a wheel; up: it lies flat."""
    prof = [(r * 0.62, 0.0), (r, w * 0.2), (r, w * 0.8), (r * 0.62, w)]
    with p.at(x, y, z) if up else p.at(x, y, z - w / 2, rx=90):
        p.lathe("auto_tyre", 0, 0, prof, n, False)
        p.lathe("auto_tyre", 0, 0, [(r * 0.62, w), (r * 0.62, 0.0)], n, False)


def ball(p, mat, x, y, z, r, n=6):
    p.lathe(mat, x, z, [(0, y - r), (r * 0.87, y - r * 0.5), (r * 0.87, y + r * 0.5), (0, y + r)], n, False)


def car(p, L, H, body, cabin, wide=0.88, wheels=1.38):
    """Drawn along z, its front at +z. body: the lower outline [(along, height)], cabin: (belt back, belt front, roof back, roof front, belt height)."""
    with p.at(ry=-90):
        p.slab("auto_paint_tint", body, -wide, wide)
        b0, b1, r0, r1, y = cabin
        B = [(b0, y, -wide * 0.93), (b1, y, -wide * 0.93), (b1, y, wide * 0.93), (b0, y, wide * 0.93)]
        R = [(r0, H, -wide * 0.72), (r1, H, -wide * 0.72), (r1, H, wide * 0.72), (r0, H, wide * 0.72)]
        for i, j in ((1, 0), (2, 1), (3, 2), (0, 3)):
            p.quad("auto_pane", B[i], B[j], R[j], R[i])
        p.quad("auto_paint_tint", R[3], R[2], R[1], R[0])
        for i in range(4):
            p.rod("auto_paint_tint", B[i], R[i], 0.035, 4)
        m = (b0 + b1) / 2
        for s in (-1, 1):
            p.rod("auto_paint_tint", (m, y, s * wide * 0.935), ((r0 + r1) / 2, H, s * wide * 0.725), 0.04, 4)
            for x in (-wheels, wheels):
                wheel(p, x, 0.32, s * (wide - 0.09), 0.32, 0.2)
        front, back = L / 2, -L / 2
        for s in (-1, 1):
            p.box("laminate_white", front - 0.06, 0.58, s * 0.62 - 0.16, front + 0.012, 0.72, s * 0.62 + 0.16, "-x")
            p.box("auto_red", back - 0.012, 0.66, s * 0.66 - 0.12, back + 0.06, 0.84, s * 0.66 + 0.12, "+x")
        p.box("plastic_black", front - 0.02, 0.3, -0.7, front + 0.03, 0.46, 0.7, "-x")
        p.box("plastic_black", back - 0.03, 0.3, -0.7, back + 0.02, 0.46, 0.7, "+x")
        p.box("plastic_white", back - 0.036, 0.52, -0.24, back, 0.64, 0.24, "+x")
    f = p.far
    with f.at(ry=-90):
        f.slab("auto_paint_tint", [body[0], body[1], *body[3:]], -wide, wide)
        for i, j in ((1, 0), (2, 1), (3, 2), (0, 3)):
            f.quad("auto_pane", B[i], B[j], R[j], R[i])
        f.quad("auto_paint_tint", R[3], R[2], R[1], R[0])
        for s in (-1, 1):
            for x in (-wheels, wheels):
                f.box("auto_tyre", x - 0.29, 0, s * (wide - 0.09) - 0.1, x + 0.29, 0.6, s * (wide - 0.09) + 0.11, "-y")
    p.solid(-wide - 0.04, -L / 2, wide + 0.04, L / 2, H)


def legs(p, mat, w, d, h, t=0.05):
    for x in (-1, 1):
        for z in (-1, 1):
            p.box(mat, x * (w / 2 - t / 2) - t / 2, 0, z * (d / 2 - t / 2) - t / 2, x * (w / 2 - t / 2) + t / 2, h, z * (d / 2 - t / 2) + t / 2)


def far_box(p, mat, x0, z0, x1, z1, y1, y0=0.0):
    p.far.box(mat, x0, y0, z0, x1, y1, z1)


def seat(p, x, cloth="fabric_tint", wood="oak_dark", back=0.92):
    """One folding seat of a row, tipped down, its middle at x."""
    with p.at(x, 0.43, 0.0):
        p.box(cloth, -0.235, 0.0, -0.2, 0.235, 0.09, 0.24)
    with p.at(x, 0.5, -0.2, rx=-12):
        p.box(cloth, -0.235, 0, -0.03, 0.235, back - 0.5, 0.045)
        p.box(wood, -0.24, 0.02, -0.055, 0.24, back - 0.47, -0.03, "+z")


def seat_row(p, n, cloth="fabric_tint", wood="oak_dark", pitch=0.53, tablet=False):
    """n folding seats side by side, looking to +z."""
    w = n * pitch
    for i in range(n):
        seat(p, -w / 2 + pitch * (i + 0.5), cloth, wood)
    for i in range(n + 1):
        x = -w / 2 + pitch * i
        p.box("steel_dark", x - 0.022, 0, -0.16, x + 0.022, 0.6, 0.06)
        p.box(wood, x - 0.028, 0.6, -0.2, x + 0.028, 0.64, 0.2)
        if tablet and i < n:
            p.box("laminate_grey", x + 0.02, 0.66, 0.1, x + 0.3, 0.68, 0.42)
    f = p.far
    f.box(cloth, -w / 2, 0.40, -0.2, w / 2, 0.5, 0.24, "-y")
    f.quad(cloth, (-w / 2, 0.5, -0.18), (w / 2, 0.5, -0.18), (w / 2, 0.93, -0.27), (-w / 2, 0.93, -0.27))
    f.quad(wood, (w / 2, 0.4, -0.2), (-w / 2, 0.4, -0.2), (-w / 2, 0.95, -0.3), (w / 2, 0.95, -0.3))
    p.solid(-w / 2 - 0.03, -0.3, w / 2 + 0.03, 0.24, 0.93)


def parts(K):
    shops(K)
    garage(K)
    works(K)
    arts(K)
    stage(K)
    office(K)


# ---- shops -------------------------------------------------------------------------------------------

def shops(K):
    p = K.part("auto_bicycle", tags="shop bicycle")                  # along x, its front at +x
    for x in (-0.52, 0.52):
        ring = [(x + 0.33 * math.cos(2 * math.pi * k / 12), 0.35 + 0.33 * math.sin(2 * math.pi * k / 12), 0) for k in range(12)]
        for a, b in zip(ring, ring[1:] + ring[:1]):
            p.rod("auto_tyre", a, b, 0.017, 4)
        for k in range(4):
            t = math.pi * k / 4
            p.rod("chrome", (x - 0.32 * math.cos(t), 0.35 - 0.32 * math.sin(t), 0), (x + 0.32 * math.cos(t), 0.35 + 0.32 * math.sin(t), 0), 0.004, 3)
        p.far.sheet("plastic_grey", (x - 0.3, 0.05, 0), (x + 0.3, 0.05, 0), (x + 0.3, 0.65, 0), (x - 0.3, 0.65, 0))
    F = {"bb": (-0.08, 0.3, 0), "seat": (-0.2, 0.86, 0), "head": (0.38, 0.84, 0), "low": (0.4, 0.72, 0), "rear": (-0.52, 0.35, 0), "front": (0.52, 0.35, 0)}
    for a, b, r in (("bb", "seat", 0.017), ("bb", "low", 0.02), ("seat", "head", 0.017), ("rear", "bb", 0.011), ("rear", "seat", 0.011), ("head", "front", 0.015)):
        p.rod("auto_paint_tint", F[a], F[b], r, 5)
        p.far.rod("auto_paint_tint", F[a], F[b], 0.02, 3)
    p.rod("chrome", (-0.2, 0.86, 0), (-0.23, 0.97, 0), 0.012, 5)
    p.box("leather_black", -0.36, 0.96, -0.06, -0.1, 1.0, 0.06)
    p.rod("chrome", (0.38, 0.84, 0), (0.42, 0.98, 0), 0.012, 5)
    p.rod("plastic_black", (0.42, 0.98, -0.26), (0.42, 0.98, 0.26), 0.014, 5)
    p.rod("chrome", (-0.08, 0.3, -0.09), (-0.08, 0.3, 0.09), 0.07, 8, True)
    p.solid(-0.85, -0.2, 0.85, 0.2, 1.0)
    p = K.part("auto_bike_stand", tags="shop bicycle")
    p.box("steel_dark", -0.3, 0, -0.25, 0.3, 0.03, 0.25)
    p.rod("steel", (0, 0.03, 0), (0, 1.45, 0), 0.025, 6)
    p.rod("steel", (0, 1.42, 0), (0, 1.42, 0.35), 0.02, 6)
    p.box("auto_red", -0.04, 1.36, 0.33, 0.04, 1.48, 0.45)
    p.box("steel_dark", -0.22, 0.95, -0.1, 0.22, 0.98, 0.16)
    p.solid(-0.3, -0.25, 0.3, 0.4, 1.5)

    p = K.part("auto_chair_barber", tags="shop chair")
    p.cyl("chrome", 0, 0, 0, 0.05, 0.32, n=10)
    p.cyl("chrome", 0, 0, 0.05, 0.42, 0.07, n=8)
    p.box("fabric_tint", -0.27, 0.42, -0.22, 0.27, 0.56, 0.3)
    with p.at(0, 0.56, -0.2, rx=-14):
        p.box("fabric_tint", -0.26, 0, -0.06, 0.26, 0.55, 0.05)
        p.box("fabric_tint", -0.13, 0.6, -0.05, 0.13, 0.78, 0.04)
        p.box("chrome", -0.03, 0.52, -0.04, 0.03, 0.62, -0.02)
    for x in (-1, 1):
        p.box("chrome", x * 0.31 - 0.03, 0.45, -0.18, x * 0.31 + 0.03, 0.74, -0.12)
        p.box("leather_black", x * 0.31 - 0.04, 0.74, -0.2, x * 0.31 + 0.04, 0.79, 0.22)
    p.box("chrome", -0.2, 0.14, 0.42, 0.2, 0.18, 0.62)
    p.rod("chrome", (0, 0.42, 0.25), (0, 0.17, 0.48), 0.025, 5)
    p.solid(-0.35, -0.4, 0.35, 0.62, 1.2)

    p = K.part("auto_bin_records", tags="shop records")              # 1.2 wide, looks to +z
    legs(p, "steel_dark", 1.16, 0.62, 0.6)
    p.box("auto_wood_tint", -0.6, 0.55, -0.35, 0.6, 0.9, 0.35, "+y")
    p.box("auto_wood_tint", -0.6, 0.84, -0.35, 0.6, 1.0, -0.32)
    hues = ("#A2382E", "#2F5F7A", "#D2A03C", "#3B3B3E", "#6F8F5A", "#C8C0AE", "#7B4A6E", "#B5652F")
    for c in range(3):
        for k in range(8):
            z = 0.28 - k * 0.075
            with p.at(-0.4 + c * 0.4, 0.62, z, rx=-14):
                p.quad(hues[(c * 3 + k * 5) % 8], (-0.16, 0, 0), (0.16, 0, 0), (0.16, 0.34, 0), (-0.16, 0.34, 0))
        p.quad("paper", (-0.56 + c * 0.4, 0.93, -0.27), (-0.24 + c * 0.4, 0.93, -0.27), (-0.24 + c * 0.4, 0.93, -0.32), (-0.56 + c * 0.4, 0.93, -0.32))
    far_box(p, "auto_wood_tint", -0.6, -0.35, 0.6, 0.35, 0.92, 0.5)
    p.solid(-0.6, -0.35, 0.6, 0.35, 1.0)

    p = K.part("auto_shelf_frames", "wall", tags="shop optician")    # lit shelves of spectacles, 1.2 wide
    p.box("auto_wood_tint", -0.6, 0.0, 0.0, 0.6, 0.62, 0.32, "-z")
    p.box("laminate_white", -0.6, 0.62, 0.0, 0.6, 2.2, 0.03, "-z")
    p.box("auto_wood_tint", -0.62, 0.62, 0.0, -0.6, 2.25, 0.26, "-z")
    p.box("auto_wood_tint", 0.6, 0.62, 0.0, 0.62, 2.25, 0.26, "-z")
    p.box("auto_wood_tint", -0.62, 2.2, 0.0, 0.62, 2.28, 0.26, "-z")
    p.box("lamp_white", -0.55, 2.17, 0.14, 0.55, 2.2, 0.2, "-z+y")
    for k in range(6):
        y = 0.86 + k * 0.23
        p.box("glass", -0.59, y, 0.03, 0.59, y + 0.012, 0.18, "-z")
        for i in range(6):
            x, c = -0.48 + i * 0.19, ("plastic_black", "auto_red", "oak_dark", "auto_drum", "chrome")[(i * 2 + k * 3) % 5]
            for s in (-1, 1):
                p.box(c, x + s * 0.035 - 0.028, y + 0.02, 0.13, x + s * 0.035 + 0.028, y + 0.06, 0.137)
    p.light(0, 2.1, 0.3, 0.5)
    f = p.far
    f.box("auto_wood_tint", -0.6, 0, 0, 0.6, 0.62, 0.32, "-z")
    f.box("laminate_white", -0.6, 0.62, 0, 0.6, 2.28, 0.05, "-z")
    p.solid(-0.62, 0, 0.62, 0.32, 2.2)

    p = K.part("auto_scope", tags="shop optician")                   # test chair with its arm of lenses
    p.cyl("steel_dark", 0, 0, 0, 0.4, 0.18, 0.09, n=8)
    p.box("fabric_tint", -0.27, 0.4, -0.24, 0.27, 0.54, 0.26)
    with p.at(0, 0.54, -0.22, rx=-8):
        p.box("fabric_tint", -0.25, 0, -0.06, 0.25, 0.72, 0.04)
    p.rod("steel", (-0.5, 0, -0.25), (-0.5, 1.75, -0.25), 0.03, 6)
    p.cyl("steel_dark", -0.5, -0.25, 0, 0.04, 0.2, n=8)
    p.rod("steel", (-0.5, 1.5, -0.25), (0, 1.32, 0.32), 0.018, 5)
    p.box("plastic_black", -0.16, 1.12, 0.26, 0.16, 1.32, 0.38)
    p.cyl("lamp_warm", -0.5, -0.25, 1.72, 1.8, 0.09, n=8)
    p.solid(-0.62, -0.42, 0.3, 0.42, 1.5)

    p = K.part("auto_bench_plants", tags="shop plants")              # 1.8 x 0.8, pots in rows
    legs(p, "steel_dark", 1.76, 0.76, 0.7)
    p.box("auto_wood_tint", -0.9, 0.66, -0.4, 0.9, 0.72, 0.4)
    p.box("auto_wood_tint", -0.86, 0.2, -0.36, 0.86, 0.23, 0.36)
    for i in range(6):
        for j in range(3):
            x, z, h = -0.74 + i * 0.295, -0.25 + j * 0.25, 0.12 + 0.05 * ((i * 7 + j * 5) % 4)
            p.cyl("auto_clay" if (i + j) % 3 else "plastic_black", x, z, 0.72, 0.84, 0.05, 0.068, n=6)
            g = ("auto_leaf", "auto_leaf_dark", "plant_green")[(i * 2 + j) % 3]
            for k in range(4):
                a = k * math.pi / 2 + i + j
                q = (x + 0.12 * math.cos(a), 0.84 + h, z + 0.12 * math.sin(a))
                p.sheet(g, (x - 0.02, 0.83, z), (x + 0.02, 0.83, z), (q[0] + 0.02, q[1], q[2] + 0.02), (q[0] - 0.02, q[1] - 0.03, q[2] - 0.02))
            if (i + 2 * j) % 4 == 0:
                ball(p, "auto_petal_tint", x, 0.86 + h, z, 0.035, 5)
    p.far.box("auto_wood_tint", -0.9, 0.62, -0.4, 0.9, 0.72, 0.4)
    p.far.box("auto_leaf", -0.84, 0.74, -0.34, 0.84, 0.98, 0.34)
    p.solid(-0.9, -0.4, 0.9, 0.4, 1.0)

    p = K.part("auto_stand_fruit", tags="shop grocer")               # sloping stand with six crates, 1.5 wide
    p.slab("auto_wood_tint", [(-0.5, 0), (0.42, 0), (0.42, 0.45), (-0.5, 0.95)], -0.75, 0.75) if False else None
    for s in (-1, 1):
        p.box("auto_wood_tint", s * 0.73 - 0.02, 0, -0.42, s * 0.73 + 0.02, 0.5, 0.42)
    for r, (y, z) in enumerate(((0.55, 0.22), (0.8, -0.2))):
        for c in range(3):
            x = -0.5 + c * 0.5
            with p.at(x, y, z, rx=18):
                p.box("pine", -0.24, -0.1, -0.2, 0.24, 0.04, 0.2, "+y")
                m = ("auto_red", "auto_orange", "auto_leaf", "auto_yellow", "auto_leaf_dark", "auto_plum")[r * 3 + c]
                p.box(m, -0.22, -0.02, -0.18, 0.22, 0.0, 0.18, "-y")
                for i in range(4):
                    for j in range(3):
                        ball(p, m, -0.16 + i * 0.107, 0.03, -0.12 + j * 0.12, 0.052, 5)
    p.far.quad("auto_orange", (-0.74, 0.5, 0.42), (0.74, 0.5, 0.42), (0.74, 0.92, -0.42), (-0.74, 0.92, -0.42))
    p.far.box("auto_wood_tint", -0.74, 0, -0.42, 0.74, 0.5, 0.42)
    p.solid(-0.75, -0.42, 0.75, 0.42, 0.95)

    p = K.part("auto_guitar_wall", "wall", tags="shop music")        # hangs by its head, foot of the body at y 0
    p.slab("auto_paint_tint", [(-0.17, 0.02), (0.17, 0.02), (0.19, 0.16), (0.12, 0.28), (0.15, 0.42), (-0.15, 0.42), (-0.12, 0.28), (-0.19, 0.16)], 0.06, 0.12)
    p.box("oak_dark", -0.028, 0.36, 0.12, 0.028, 0.92, 0.14)
    p.box("plastic_black", -0.04, 0.92, 0.1, 0.04, 1.08, 0.13)
    p.box("chrome", -0.05, 0.14, 0.12, 0.05, 0.17, 0.13)
    p.box("steel_dark", -0.03, 0.9, 0.0, 0.03, 0.94, 0.1)
    p = K.part("auto_basket_wood", tags="shop display")
    p.cyl("pine", 0, 0, 0, 0.34, 0.22, 0.28, n=8)
    p.cyl("auto_petal_tint", 0, 0, 0.34, 0.42, 0.26, 0.1, n=8)
    p.solid(-0.27, -0.27, 0.27, 0.27, 0.42)


# ---- garages -----------------------------------------------------------------------------------------

def garage(K):
    p = K.part("auto_car_sedan", tags="garage car")
    car(p, 4.6, 1.45, [(-2.28, 0.28), (2.28, 0.28), (2.3, 0.6), (2.12, 0.78), (1.05, 0.93), (-1.55, 0.97), (-2.2, 0.92)], (-1.75, 1.0, -1.05, 0.25, 0.93))
    p = K.part("auto_car_hatch", tags="garage car")
    car(p, 4.0, 1.52, [(-1.98, 0.28), (1.98, 0.28), (2.0, 0.62), (1.8, 0.82), (0.95, 0.96), (-1.9, 1.0), (-2.0, 0.6)], (-1.85, 0.95, -1.5, 0.3, 0.95), 0.86, 1.24)
    p = K.part("auto_car_suv", tags="garage car")
    car(p, 4.7, 1.75, [(-2.32, 0.34), (2.32, 0.34), (2.34, 0.75), (2.15, 0.98), (1.1, 1.1), (-2.2, 1.12), (-2.34, 0.7)], (-2.12, 1.1, -1.85, 0.35, 1.08), 0.92, 1.42)

    p = K.part("auto_lift_posts", tags="garage lift")                # two posts 2.9 apart, arms low
    for s in (-1, 1):
        x = s * 1.45
        p.box("auto_paint_tint", x - 0.14, 0, -0.16, x + 0.14, 3.3, 0.16)
        p.box("steel_dark", x - s * 0.14 - 0.03, 0.1, -0.09, x - s * 0.14 + 0.03, 3.1, 0.09)
        p.box("steel_dark", x - 0.25, 0, -0.3, x + 0.25, 0.02, 0.3)
        p.box("auto_yellow", x - s * 0.2 - 0.09, 0.1, -0.15, x - s * 0.2 + 0.09, 0.45, 0.15)
        for z in (-1, 1):
            p.rod("auto_yellow", (x - s * 0.22, 0.16, z * 0.1), (x - s * 0.75, 0.13, z * 0.9), 0.045, 4, True)
            p.cyl("auto_tyre", x - s * 0.75, z * 0.9, 0.1, 0.2, 0.07, n=6)
        p.solid(x - 0.25, -0.3, x + 0.25, 0.3, 2.0)
    p.box("auto_paint_tint", -1.45, 3.3, -0.08, 1.45, 3.42, 0.08)
    p.box("steel_dark", 1.62, 0.9, -0.12, 1.76, 1.35, 0.12)

    p = K.part("auto_tyre_rack", "wall", tags="garage tyres")        # 1.9 wide, two rows of standing tyres
    for x in (-0.93, 0.93):
        for z in (0.06, 0.62):
            p.box("steel_dark", x - 0.025, 0, z - 0.025, x + 0.025, 1.95, z + 0.025)
    for y in (0.2, 1.1):
        for z in (0.16, 0.5):
            p.rod("steel_dark", (-0.93, y, z), (0.93, y, z), 0.02, 4)
        for i in range(7):
            with p.at(-0.76 + i * 0.25, y + 0.31, 0.33, rz=90):
                p.lathe("auto_tyre", 0, 0, [(0.2, -0.1), (0.33, -0.08), (0.33, 0.08), (0.2, 0.1)], 8, False)
        p.far.box("auto_tyre", -0.88, y, 0.04, 0.88, y + 0.62, 0.62, "-z")
    p.solid(-0.95, 0, 0.95, 0.68, 1.9)
    p = K.part("auto_tyres", tags="garage tyres")                    # a pile of four
    for k in range(4):
        tyre(p, 0.02 * (k % 2), k * 0.21, 0.015 * (k % 3), n=9)
    p.far.cyl("auto_tyre", 0, 0, 0, 0.84, 0.32, n=7)
    p.solid(-0.33, -0.33, 0.33, 0.33, 0.84)

    p = K.part("auto_cabinet_tools", "wall", tags="garage tools")    # roller cabinet with a chest on top
    p.box("auto_paint_tint", -0.42, 0.12, 0.03, 0.42, 0.95, 0.48, "-z")
    p.box("auto_paint_tint", -0.4, 0.97, 0.03, 0.4, 1.35, 0.42, "-z")
    for k, y in enumerate((0.2, 0.34, 0.48, 0.62, 0.76)):
        p.box("chrome", -0.38, y + 0.085, 0.48, 0.38, y + 0.105, 0.5, "-z")
    for y in (1.02, 1.12, 1.22):
        p.box("chrome", -0.36, y + 0.06, 0.42, 0.36, y + 0.075, 0.436, "-z")
    for x in (-0.34, 0.34):
        for z in (0.1, 0.4):
            p.cyl("auto_tyre", x, z, 0, 0.12, 0.05, n=6)
    p.box("steel_dark", -0.43, 0.95, 0.02, 0.43, 0.97, 0.5, "-z")
    p.solid(-0.43, 0, 0.43, 0.5, 1.35)

    p = K.part("auto_compressor", tags="garage")
    p.rod("auto_red", (-0.6, 0.45, 0), (0.6, 0.45, 0), 0.26, 10, True)
    for x in (-0.45, 0.45):
        p.box("steel_dark", x - 0.03, 0, -0.2, x + 0.03, 0.25, 0.2)
    p.box("steel_dark", -0.35, 0.7, -0.17, 0.05, 0.98, 0.17)
    p.cyl("steel", 0.25, 0, 0.7, 1.0, 0.12, n=8)
    p.box("auto_yellow", -0.4, 0.68, 0.18, 0.4, 0.95, 0.22)
    p.solid(-0.62, -0.28, 0.62, 0.28, 1.0)
    p = K.part("auto_barrel", tags="garage")
    p.cyl("auto_drum", 0, 0, 0, 0.88, 0.29, n=10)
    p.cyl("steel_dark", 0, 0, 0.29, 0.31, 0.3, n=10, caps=False)
    p.cyl("steel_dark", 0, 0, 0.58, 0.6, 0.3, n=10, caps=False)
    p.cyl("steel", 0.12, 0, 0.88, 1.12, 0.025, n=5)
    p.solid(-0.3, -0.3, 0.3, 0.3, 0.9)
    p = K.part("auto_jack", tags="garage")
    p.box("auto_red", -0.16, 0.05, -0.35, 0.16, 0.17, 0.35)
    p.cyl("steel_dark", 0, 0.25, 0.17, 0.24, 0.06, n=6)
    p.rod("steel", (0, 0.15, -0.35), (0, 0.95, -0.75), 0.018, 5)
    p = K.part("auto_pipes", "wall", tags="garage exhaust")          # exhaust pipes and boxes hung on a wall, 2.0 wide, from y 1.2
    for y in (1.25, 1.75, 2.25):
        p.box("steel_dark", -1.0, y, 0, 1.0, y + 0.04, 0.05, "-z")
    for i in range(7):
        x = -0.85 + i * 0.28
        p.rod("steel", (x, 1.2 + 0.1 * (i % 3), 0.09), (x + 0.04, 2.4 - 0.12 * (i % 2), 0.09), 0.03, 6, True)
        if i % 2:
            p.rod("stainless", (x, 1.55, 0.13), (x + 0.02, 2.0, 0.13), 0.085, 7, True)
    p = K.part("auto_reel", "ceiling", tags="garage")                # hose reel
    p.rod("steel_dark", (0, 0, 0), (0, -0.3, 0), 0.03, 5)
    p.rod("auto_yellow", (-0.1, -0.5, 0), (0.1, -0.5, 0), 0.24, 10, True)
    p.rod("auto_tyre", (0.05, -0.6, 0.1), (0.05, -1.6, 0.1), 0.012, 4)

    p = K.part("auto_wheelstop", tags="garage parking")
    p.slab("auto_floor_pale", [(-0.09, 0), (0.09, 0), (0.05, 0.12), (-0.05, 0.12)], -0.9, 0.9) if False else p.box("concrete", -0.9, 0, -0.08, 0.9, 0.11, 0.08)
    p = K.part("auto_barrier", tags="garage parking")                # barrier with its arm down across +x
    p.box("auto_yellow", -0.18, 0, -0.16, 0.18, 1.05, 0.16)
    p.box("steel_dark", -0.2, 1.05, -0.18, 0.2, 1.1, 0.18)
    for k in range(6):
        p.box("auto_red" if k % 2 else "plastic_white", 0.18 + k * 0.45, 0.88, -0.03, 0.63 + k * 0.45, 0.97, 0.03)
    p.solid(-0.2, -0.18, 2.88, 0.18, 1.1)
    p = K.part("auto_paypost", tags="garage parking")
    p.box("auto_drum", -0.18, 0, -0.14, 0.18, 1.5, 0.14)
    p.box("screen", -0.12, 1.15, 0.14, 0.12, 1.32, 0.145, "-z")
    p.box("steel", -0.1, 0.9, 0.14, 0.1, 1.05, 0.15, "-z")
    p.solid(-0.18, -0.14, 0.18, 0.14, 1.5)


# ---- workshops ---------------------------------------------------------------------------------------

def works(K):
    p = K.part("auto_robot", tags="workshop robot")                  # an arm on its foot, about 1.9 high
    p.cyl("steel_dark", 0, 0, 0, 0.25, 0.34, 0.3, n=10)
    p.cyl("auto_paint_tint", 0, 0, 0.25, 0.6, 0.24, n=10)
    p.box("auto_paint_tint", -0.16, 0.55, -0.2, 0.16, 0.85, 0.2)
    p.rod("auto_paint_tint", (0, 0.75, 0), (0, 1.65, -0.25), 0.12, 6, True)
    p.rod("steel_dark", (-0.2, 1.65, -0.25), (0.2, 1.65, -0.25), 0.15, 8, True)
    p.rod("auto_paint_tint", (0, 1.7, -0.25), (0, 1.55, 0.75), 0.095, 6, True)
    p.rod("steel_dark", (0, 1.55, 0.72), (0, 1.2, 0.8), 0.06, 6, True)
    p.box("steel", -0.11, 1.12, 0.74, -0.07, 1.24, 0.86)
    p.box("steel", 0.07, 1.12, 0.74, 0.11, 1.24, 0.86)
    p.far.cyl("auto_paint_tint", 0, 0, 0, 0.7, 0.28, n=6)
    p.far.rod("auto_paint_tint", (0, 0.7, 0), (0, 1.65, -0.25), 0.12, 4)
    p.far.rod("auto_paint_tint", (0, 1.65, -0.25), (0, 1.4, 0.8), 0.09, 4)
    p.solid(-0.36, -0.42, 0.36, 0.5, 1.9)
    p = K.part("auto_fence", tags="workshop fence")                  # mesh panel 1.2 wide, 2.0 high
    for x in (-0.6, 0.6):
        p.box("auto_yellow", x - 0.03, 0, -0.03, x + 0.03, 2.05, 0.03)
    for y in (0.12, 2.0):
        p.box("auto_yellow", -0.57, y - 0.02, -0.015, 0.57, y + 0.02, 0.015)
    for i in range(1, 8):
        x = -0.6 + 0.15 * i
        p.sheet("steel_dark", (x - 0.004, 0.14, 0), (x + 0.004, 0.14, 0), (x + 0.004, 1.98, 0), (x - 0.004, 1.98, 0))
    for i in range(1, 9):
        y = 0.12 + 0.21 * i
        p.sheet("steel_dark", (-0.57, y - 0.004, 0), (0.57, y - 0.004, 0), (0.57, y + 0.004, 0), (-0.57, y + 0.004, 0))
    for x in (-0.6, 0.6):
        p.far.box("auto_yellow", x - 0.03, 0, -0.03, x + 0.03, 2.05, 0.03)
    p.far.box("auto_yellow", -0.57, 1.98, -0.015, 0.57, 2.02, 0.015)
    p.solid(-0.62, -0.04, 0.62, 0.04, 2.05)
    p = K.part("auto_belt", tags="workshop conveyor")                # 2.0 of roller conveyor along x
    for x in (-0.85, 0.85):
        for z in (-0.35, 0.35):
            p.box("steel_dark", x - 0.03, 0, z - 0.03, x + 0.03, 0.72, z + 0.03)
    for z in (-0.4, 0.4):
        p.box("auto_paint_tint", -1.0, 0.7, z - 0.03, 1.0, 0.84, z + 0.03)
    p.box("auto_tyre", -1.0, 0.78, -0.37, 1.0, 0.81, 0.37)
    for k in range(2):
        p.box("#B98C58", -0.55 + k * 1.05, 0.81, -0.2, -0.15 + k * 1.05, 1.08, 0.2)
    p.solid(-1.0, -0.43, 1.0, 0.43, 1.05)
    p = K.part("auto_mill_cabinet", tags="workshop machine")         # closed machining centre
    p.box("auto_machine_pale", -1.3, 0.1, -1.05, 1.3, 2.3, 0.95)
    p.box("steel_dark", -1.25, 0, -1.0, 1.25, 0.1, 0.9)
    p.box("auto_paint_tint", -1.31, 1.95, -1.06, 1.31, 2.42, 0.96)
    p.box("auto_pane", -0.72, 0.95, 0.95, 0.2, 1.75, 0.965, "-z")
    p.box("steel", 0.22, 0.85, 0.95, 0.27, 1.8, 1.0, "-z")
    p.box("plastic_grey", 0.6, 1.0, 0.95, 1.15, 1.75, 1.1, "-z")
    p.box("screen", 0.68, 1.35, 1.1, 1.07, 1.65, 1.106, "-z")
    for k in range(3):
        for i in range(4):
            p.box("auto_yellow" if (k, i) == (0, 0) else "laminate_white", 0.7 + i * 0.1, 1.06 + k * 0.08, 1.1, 0.76 + i * 0.1, 1.11 + k * 0.08, 1.112, "-z")
    p.rod("steel_dark", (1.1, 2.42, -0.8), (1.1, 2.75, -0.8), 0.03, 5)
    p.cyl("lamp_always", 1.1, -0.8, 2.75, 2.9, 0.045, n=6)
    p.far.box("auto_machine_pale", -1.3, 0, -1.05, 1.3, 1.95, 0.95)
    p.far.box("auto_paint_tint", -1.31, 1.95, -1.06, 1.31, 2.42, 0.96)
    p.solid(-1.3, -1.05, 1.3, 1.0, 2.4)
    p = K.part("auto_mill", tags="workshop machine")                 # upright milling machine
    p.box("auto_machine", -0.3, 0, -0.5, 0.3, 0.2, 0.55)
    p.box("auto_machine", -0.2, 0.2, -0.5, 0.2, 1.6, -0.1)
    p.box("auto_machine", -0.2, 0.7, -0.1, 0.2, 0.95, 0.4)
    p.box("steel", -0.65, 0.95, 0.0, 0.65, 1.04, 0.3)
    p.box("auto_machine", -0.14, 1.6, -0.55, 0.14, 1.8, 0.5)
    p.box("auto_machine", -0.12, 1.35, 0.25, 0.12, 2.05, 0.5)
    p.cyl("steel", 0, 0.37, 1.15, 1.35, 0.045, n=6)
    p.rod("steel_dark", (-0.65, 0.99, 0.15), (-0.72, 0.99, 0.15), 0.1, 8, True)
    p.box("steel_dark", -0.1, 1.04, 0.08, 0.1, 1.12, 0.22)
    p.box("plastic_grey", 0.28, 1.3, 0.1, 0.5, 1.5, 0.16)
    p.far.box("auto_machine", -0.25, 0, -0.5, 0.25, 1.8, 0.3)
    p.far.box("steel", -0.65, 0.92, 0.0, 0.65, 1.04, 0.3)
    p.solid(-0.7, -0.55, 0.7, 0.55, 2.0)
    p = K.part("auto_lathe", tags="workshop machine")                # along x, worked from +z
    p.box("auto_machine", -0.9, 0, -0.25, -0.45, 0.8, 0.25)
    p.box("auto_machine", 0.5, 0, -0.25, 0.9, 0.8, 0.25)
    p.box("auto_machine", -0.9, 0.8, -0.2, 0.9, 0.95, 0.2)
    p.box("auto_machine", -0.9, 0.95, -0.25, -0.42, 1.35, 0.25)
    p.rod("steel", (-0.42, 1.15, 0), (-0.3, 1.15, 0), 0.12, 8, True)
    p.rod("steel", (-0.3, 1.15, 0), (0.35, 1.15, 0), 0.03, 6, True)
    p.box("auto_machine", 0.45, 0.95, -0.12, 0.7, 1.22, 0.12)
    p.box("steel_dark", -0.05, 0.95, -0.2, 0.2, 1.08, 0.26)
    p.rod("steel", (0.08, 1.0, 0.26), (0.08, 1.0, 0.33), 0.08, 8, True)
    p.box("steel_dark", -0.9, 0.55, -0.4, 0.9, 0.6, 0.3)
    p.solid(-0.92, -0.42, 0.92, 0.35, 1.35)
    p = K.part("auto_saw_table", tags="workshop wood")
    p.box("auto_machine", -0.35, 0, -0.35, 0.35, 0.8, 0.35)
    p.box("steel", -0.85, 0.8, -0.45, 0.65, 0.87, 0.45)
    p.box("auto_red", 0.32, 0.87, -0.45, 0.38, 0.95, 0.45)
    p.box("steel", -0.004, 0.87, -0.12, 0.004, 0.97, 0.12)
    p.box("auto_yellow", -0.03, 0.97, -0.2, 0.03, 1.02, 0.16)
    p.solid(-0.85, -0.45, 0.65, 0.45, 0.95)
    p = K.part("auto_rack_timber", "wall", tags="workshop wood")     # 2.4 wide, boards on arms
    for x in (-0.9, 0, 0.9):
        p.box("steel_dark", x - 0.04, 0, 0.0, x + 0.04, 2.3, 0.08, "-z")
        for y in (0.35, 0.95, 1.55, 2.1):
            p.box("steel_dark", x - 0.03, y - 0.05, 0.08, x + 0.03, y, 0.6, "-z")
    for r, y in enumerate((0.35, 0.95, 1.55, 2.1)):
        z, k = 0.1, 0
        while z < 0.54:
            w = (0.09, 0.14, 0.11, 0.18)[(k + r) % 4]
            h = (0.05, 0.1, 0.08, 0.03)[(k * 3 + r) % 4]
            p.box(("pine", "oak", "oak_light", "birch_ply", "walnut")[(k + 2 * r) % 5], -1.2 + 0.07 * (k % 3), y, z, 1.2 - 0.1 * ((k + r) % 3), y + h, z + w - 0.01)
            z += w
            k += 1
    for y in (0.35, 0.95, 1.55, 2.1):
        p.far.box("oak", -1.2, y - 0.03, 0.05, 1.2, y + 0.08, 0.55, "-z")
    p.solid(-1.2, 0, 1.2, 0.62, 2.2)
    p = K.part("auto_extractor", tags="workshop wood")
    p.box("steel_dark", -0.4, 0, -0.3, 0.4, 0.1, 0.3)
    p.cyl("auto_canvas", -0.1, 0, 1.1, 1.95, 0.24, 0.2, n=9)
    p.cyl("steel", -0.1, 0, 0.9, 1.1, 0.26, n=9)
    p.cyl("plastic_white", -0.1, 0, 0.1, 0.9, 0.24, n=9)
    p.box("auto_machine", 0.2, 0.1, -0.16, 0.42, 0.55, 0.16)
    p.solid(-0.4, -0.3, 0.45, 0.3, 1.95)
    p = K.part("auto_laser", tags="workshop machine")                # laser cutter with its lid down
    p.box("auto_machine_pale", -0.75, 0.05, -0.45, 0.75, 0.95, 0.45)
    p.quad("auto_pane", (-0.65, 0.96, 0.38), (0.65, 0.96, 0.38), (0.65, 1.12, -0.38), (-0.65, 1.12, -0.38))
    p.slab("auto_paint_tint", [(-0.75, 0.95), (0.75, 0.95), (0.75, 0.97), (-0.75, 0.97)], -0.45, 0.45)
    p.box("auto_paint_tint", -0.75, 0.95, -0.45, 0.75, 1.15, -0.36)
    p.box("plastic_black", 0.45, 0.97, 0.38, 0.7, 1.03, 0.45)
    p.rod("steel", (0, 1.05, -0.4), (0, 1.05, -0.6), 0.08, 7, True)
    p.box("lamp_always", 0.6, 1.15, -0.42, 0.64, 1.2, -0.38)
    p.solid(-0.75, -0.6, 0.75, 0.45, 1.15)
    p = K.part("auto_printer_big", tags="workshop machine")          # tall 3-D printer
    p.box("auto_machine_pale", -0.45, 0, -0.42, 0.45, 0.55, 0.42)
    for x in (-0.42, 0.42):
        for z in (-0.39, 0.39):
            p.box("steel_dark", x - 0.03, 0.55, z - 0.03, x + 0.03, 1.6, z + 0.03)
    p.box("auto_machine_pale", -0.45, 1.6, -0.42, 0.45, 1.8, 0.42)
    p.box("steel", -0.36, 0.75, -0.33, 0.36, 0.78, 0.33)
    p.lathe("auto_paint_tint", 0, 0, [(0.16, 0.78), (0.1, 0.95), (0.18, 1.1)], 8)
    p.box("plastic_black", -0.06, 1.12, -0.06, 0.06, 1.25, 0.06)
    p.rod("steel", (-0.4, 1.2, 0), (0.4, 1.2, 0), 0.012, 4)
    p.box("screen", 0.1, 1.64, 0.42, 0.35, 1.76, 0.426, "-z")
    p.solid(-0.45, -0.42, 0.45, 0.42, 1.8)
    p = K.part("auto_plotter", tags="workshop printer studio")       # wide printer on a stand, 1.5
    for x in (-0.6, 0.6):
        p.box("steel_dark", x - 0.03, 0.08, -0.03, x + 0.03, 0.8, 0.03)
        p.box("steel_dark", x - 0.03, 0, -0.33, x + 0.03, 0.08, 0.33)
    p.box("plastic_grey", -0.8, 0.8, -0.28, 0.8, 1.08, 0.24)
    p.box("plastic_black", -0.78, 0.84, 0.24, 0.6, 0.92, 0.26, "-z")
    p.quad("paper", (-0.6, 0.25, 0.3), (0.5, 0.25, 0.3), (0.5, 0.86, 0.265), (-0.6, 0.86, 0.265))
    p.quad("auto_petal_tint", (-0.45, 0.4, 0.302), (0.3, 0.4, 0.302), (0.3, 0.75, 0.283), (-0.45, 0.75, 0.283))
    p.box("screen", 0.55, 1.08, 0.0, 0.75, 1.12, 0.18)
    p.solid(-0.8, -0.33, 0.8, 0.33, 1.1)
    p = K.part("auto_pallet", tags="workshop store")                 # a pallet with boxes
    for z in (-0.5, 0, 0.5):
        p.box("pine", -0.6, 0, z - 0.05, 0.6, 0.1, z + 0.05)
    p.box("pine", -0.6, 0.1, -0.55, 0.6, 0.13, 0.55)
    for i in range(2):
        for j in range(2):
            for k in range(2 + (i + j) % 2):
                p.box(("#B98C58", "#C49A68", "#AD8250")[(i + j * 2 + k) % 3], -0.56 + i * 0.57, 0.13 + k * 0.38, -0.5 + j * 0.51, -0.02 + i * 0.57, 0.5 + k * 0.38, -0.01 + j * 0.51)
    p.solid(-0.6, -0.55, 0.6, 0.55, 1.25)
    p = K.part("auto_vault", tags="store removal")                   # storage crate as movers use, 1.5 x 2.1 x 2.2
    p.box("birch_ply", -0.75, 0.12, -1.0, 0.75, 2.2, 1.0)
    for z in (-0.8, 0, 0.8):
        p.box("pine", -0.75, 0, z - 0.08, 0.75, 0.12, z + 0.08)
    for x in (-0.7, 0.0, 0.7):
        p.box("pine", x - 0.05, 0.12, 1.0, x + 0.05, 2.2, 1.025, "-z")
    for y in (0.2, 1.1, 2.1):
        p.box("pine", -0.75, y - 0.05, 1.0, 0.75, y + 0.05, 1.03, "-z")
    p.box("laminate_white", 0.2, 1.4, 1.03, 0.5, 1.6, 1.034, "-z")
    p.solid(-0.75, -1.0, 0.75, 1.03, 2.2)
    p = K.part("auto_handtruck", tags="store removal")
    p.box("auto_paint_tint", -0.22, 0.02, 0, 0.22, 0.04, 0.28)
    for x in (-0.18, 0.18):
        p.rod("auto_paint_tint", (x, 0.05, 0), (x, 1.2, -0.2), 0.018, 5)
        p.rod("auto_tyre", (x * 1.3, 0.12, -0.08), (x * 1.6, 0.12, -0.08), 0.12, 8, True)
    for y in (0.35, 0.7, 1.05):
        p.rod("auto_paint_tint", (-0.18, y, -0.05 - y * 0.1), (0.18, y, -0.05 - y * 0.1), 0.012, 4)
    p.solid(-0.3, -0.25, 0.3, 0.28, 1.2)
    p = K.part("auto_wrapped", tags="store removal")                 # a wardrobe under a mover's blanket
    p.box("fabric_tint", -0.5, 0.0, -0.3, 0.5, 1.75, 0.3)
    for y in (0.5, 1.2):
        p.box("auto_yellow", -0.51, y, -0.31, 0.51, y + 0.05, 0.31, "-y+y")
    p.solid(-0.5, -0.3, 0.5, 0.3, 1.75)


# ---- studios -----------------------------------------------------------------------------------------

def arts(K):
    p = K.part("auto_plinth", tags="gallery")
    p.box("auto_white_matt", -0.22, 0, -0.22, 0.22, 1.05, 0.22)
    p.solid(-0.22, -0.22, 0.22, 0.22, 1.05)
    p = K.part("auto_art_loop", "floor", tags="gallery sculpture")   # shapes of our own, for a plinth or the floor
    ring = [(0.24 * math.cos(2 * math.pi * k / 10), 0.27 + 0.24 * math.sin(2 * math.pi * k / 10), 0.09 * math.sin(4 * math.pi * k / 10)) for k in range(10)]
    for a, b in zip(ring, ring[1:] + ring[:1]):
        p.rod("auto_paint_tint", a, b, 0.045, 6)
    p = K.part("auto_art_stack", "floor", tags="gallery sculpture")
    for k in range(5):
        with p.at(0, k * 0.13, 0, ry=k * 17):
            p.box("auto_wood_tint", -0.17 + k * 0.02, 0, -0.1, 0.17 - k * 0.02, 0.125, 0.1)
    p = K.part("auto_art_tall", tags="gallery sculpture")
    for k in range(4):
        with p.at(0, 0.1 + k * 0.5, 0, ry=k * 35, rz=(-1) ** k * 6):
            p.prism("auto_paint_tint", [(0.3, 0), (-0.18, 0.2), (-0.18, -0.2)], 0, 0.5)
    p.box("concrete", -0.35, 0, -0.35, 0.35, 0.1, 0.35)
    p.solid(-0.35, -0.35, 0.35, 0.35, 2.0)
    p = K.part("auto_painting", "wall", tags="gallery picture")      # 1.8 x 1.3, colour fields of our own; middle at y 1.55
    p.box("auto_canvas", -0.9, 0.9, 0.0, 0.9, 2.2, 0.04, "-z")
    p.quad("auto_petal_tint", (-0.82, 0.98, 0.041), (0.1, 0.98, 0.041), (0.1, 1.75, 0.041), (-0.82, 1.75, 0.041))
    p.quad("fabric_tint2", (0.16, 0.98, 0.041), (0.82, 0.98, 0.041), (0.82, 1.4, 0.041), (0.16, 1.4, 0.041))
    p.quad("auto_navy", (0.16, 1.46, 0.041), (0.5, 1.46, 0.041), (0.5, 2.12, 0.041), (0.16, 2.12, 0.041))
    p.tri("auto_mustard", (-0.82, 1.81, 0.041), (0.1, 1.81, 0.041), (0.1, 2.12, 0.041))
    p = K.part("auto_wall_free", tags="gallery")                     # movable wall 2.4 x 2.9
    p.box("auto_white_matt", -1.2, 0.04, -0.12, 1.2, 2.9, 0.12)
    p.box("steel_dark", -1.1, 0, -0.1, 1.1, 0.04, 0.1)
    p.solid(-1.2, -0.12, 1.2, 0.12, 2.9)
    p = K.part("auto_cart_paint", tags="studio")
    legs(p, "steel_dark", 0.6, 0.42, 0.7, 0.03)
    p.box("auto_wood_tint", -0.3, 0.7, -0.21, 0.3, 0.74, 0.21)
    p.box("steel", -0.3, 0.3, -0.21, 0.3, 0.32, 0.21)
    for k in range(7):
        p.cyl(("auto_red", "auto_mustard", "auto_drum", "auto_leaf", "plastic_white", "auto_plum", "auto_orange")[k], -0.24 + 0.08 * k, 0.1, 0.74, 0.84, 0.026, n=6)
    p.cyl("steel", -0.15, -0.08, 0.74, 0.88, 0.06, n=7)
    for k in range(5):
        p.rod("pine", (-0.15 + 0.02 * k - 0.04, 0.86, -0.08), (-0.2 + 0.03 * k, 1.05, -0.1), 0.006, 3)
    p.cyl("plastic_white", 0.1, 0, 0.32, 0.5, 0.08, n=7)
    p.solid(-0.3, -0.21, 0.3, 0.21, 0.9)
    p = K.part("auto_donkey", tags="studio seat")                    # drawing bench: one sits astride, looking to +z
    p.box("auto_wood_tint", -0.14, 0.38, -0.5, 0.14, 0.42, 0.5)
    for z in (-0.42, 0.42):
        p.box("auto_wood_tint", -0.2, 0, z - 0.03, 0.2, 0.38, z + 0.03)
    with p.at(0, 0.42, 0.42, rx=12):
        p.box("auto_wood_tint", -0.02, 0, -0.02, 0.02, 0.6, 0.02)
        p.box("birch_ply", -0.25, 0.12, -0.05, 0.25, 0.75, -0.035)
        p.quad("paper", (0.2, 0.16, -0.052), (-0.2, 0.16, -0.052), (-0.2, 0.7, -0.052), (0.2, 0.7, -0.052))
    p.solid(-0.25, -0.5, 0.25, 0.55, 1.1)
    p = K.part("auto_bench_sculpt", tags="studio workshop")          # stout stand with a clay form
    legs(p, "oak", 0.7, 0.7, 0.85, 0.08)
    p.box("oak", -0.4, 0.85, -0.4, 0.4, 0.92, 0.4)
    p.lathe("auto_clay_grey", 0, 0, [(0.2, 0.92), (0.24, 1.1), (0.12, 1.3), (0.17, 1.45), (0.05, 1.6)], 8)
    p.solid(-0.4, -0.4, 0.4, 0.4, 1.5)
    p = K.part("auto_bins_clay", "wall", tags="studio")
    for k in range(3):
        x = -0.6 + 0.6 * k
        p.cyl("plastic_grey", x, 0.3, 0, 0.62, 0.24, 0.27, n=9)
        p.cyl("auto_clay_grey" if k < 2 else "auto_clay", x, 0.3, 0.55, 0.66, 0.25, 0.12, n=9)
    p.solid(-0.88, 0, 0.88, 0.58, 0.65)
    p = K.part("auto_press", tags="studio print")                    # etching press: a bed between two rollers, a spoked wheel
    for z in (-0.45, 0.45):
        p.box("auto_machine", -0.3, 0, z - 0.05, 0.3, 1.25, z + 0.05)
    p.box("steel", -0.95, 0.88, -0.38, 0.95, 0.93, 0.38)
    p.rod("steel", (0, 1.04, -0.42), (0, 1.04, 0.42), 0.11, 10)
    p.rod("steel", (0, 0.77, -0.42), (0, 0.77, 0.42), 0.11, 10)
    p.box("auto_canvas", -0.75, 0.93, -0.32, -0.12, 0.95, 0.32)
    for k in range(6):
        a = math.pi * k / 3
        p.rod("auto_machine", (0, 1.0, 0.56), (0.42 * math.cos(a), 1.0 + 0.42 * math.sin(a), 0.56), 0.016, 4)
        b = a + math.pi / 3
        p.rod("auto_machine", (0.42 * math.cos(a), 1.0 + 0.42 * math.sin(a), 0.56), (0.42 * math.cos(b), 1.0 + 0.42 * math.sin(b), 0.56), 0.016, 4)
    p.solid(-0.95, -0.52, 0.95, 0.6, 1.3)
    p = K.part("auto_type_case", "wall", tags="studio print")        # cabinet of flat drawers with a sloping case on it
    p.box("auto_wood_tint", -0.46, 0.06, 0.02, 0.46, 0.95, 0.6, "-z")
    for k in range(9):
        p.box("oak_dark", -0.43, 0.1 + k * 0.095, 0.6, 0.43, 0.105 + k * 0.095, 0.606, "-z")
        p.box("brass", -0.05, 0.13 + k * 0.095, 0.6, 0.05, 0.15 + k * 0.095, 0.615, "-z")
    with p.at(0, 0.95, 0.6, rx=22):
        p.box("auto_wood_tint", -0.45, 0, -0.58, 0.45, 0.04, 0, "+y")
        for i in range(8):
            for j in range(4):
                p.quad("#9A9187" if (i + j) % 2 else "#7D756C", (-0.43 + i * 0.108, 0.03, -0.02 - j * 0.135), (-0.335 + i * 0.108, 0.03, -0.02 - j * 0.135), (-0.335 + i * 0.108, 0.03, -0.14 - j * 0.135), (-0.43 + i * 0.108, 0.03, -0.14 - j * 0.135))
    p.solid(-0.46, 0, 0.46, 0.6, 1.2)
    p = K.part("auto_rack_drying", "wall", tags="studio print")      # sheets on spring trays
    for x in (-0.42, 0.42):
        for z in (0.04, 0.62):
            p.box("steel", x - 0.015, 0, z - 0.015, x + 0.015, 1.6, z + 0.015)
    for k in range(18):
        p.box("steel", -0.42, 0.15 + k * 0.078, 0.03, 0.42, 0.155 + k * 0.078, 0.63, "-z")
        if k % 3 != 1:
            p.box(("paper", "auto_mist", "auto_canvas", "auto_sand")[k % 4], -0.38, 0.156 + k * 0.078, 0.06, 0.38, 0.16 + k * 0.078, 0.6, "-z-y")
    p.far.box("steel", -0.42, 0.1, 0.03, 0.42, 1.58, 0.63, "-z")
    p.solid(-0.44, 0, 0.44, 0.65, 1.6)
    p = K.part("auto_table_screen", tags="studio print")             # screen-print table with its frame lifted
    legs(p, "steel_dark", 1.5, 0.95, 0.82, 0.05)
    p.box("laminate_white", -0.8, 0.82, -0.5, 0.8, 0.88, 0.5)
    with p.at(0, 0.9, -0.45, rx=-28):
        for a, b, c, d in ((-0.6, 0.0, 0.6, 0.05), (-0.6, 0.8, 0.6, 0.85), (-0.6, 0.05, -0.55, 0.8), (0.55, 0.05, 0.6, 0.8)):
            p.box("auto_wood_tint", a, 0, b, c, 0.04, d)
        p.sheet("auto_canvas", (-0.55, 0.01, 0.8), (0.55, 0.01, 0.8), (0.55, 0.01, 0.05), (-0.55, 0.01, 0.05))
        p.quad("auto_petal_tint", (-0.3, 0.013, 0.65), (0.3, 0.013, 0.65), (0.3, 0.013, 0.2), (-0.3, 0.013, 0.2))
    p.solid(-0.8, -0.5, 0.8, 0.5, 1.2)
    p = K.part("auto_table_cutting", tags="studio table")            # 2.4 x 1.2, green mat, 0.92 high
    legs(p, "steel_dark", 2.3, 1.1, 0.86, 0.06)
    p.box("birch_ply", -1.2, 0.86, -0.6, 1.2, 0.92, 0.6)
    p.box("#3F6A58", -1.05, 0.92, -0.45, 0.25, 0.925, 0.45)
    p.quad("paper", (-0.8, 0.927, 0.3), (-0.1, 0.927, 0.3), (-0.1, 0.927, -0.25), (-0.8, 0.927, -0.25))
    p.box("steel", -0.75, 0.927, 0.32, 0.05, 0.93, 0.36)
    p.cyl("plastic_black", 0.6, -0.3, 0.92, 1.05, 0.045, n=6)
    p.solid(-1.2, -0.6, 1.2, 0.6, 0.95)
    p = K.part("auto_model", "floor", tags="studio table-top")       # block model of a street, for a table
    p.box("birch_ply", -0.45, 0, -0.32, 0.45, 0.03, 0.32)
    for k, (x, z, w, d, h) in enumerate(((-0.3, -0.18, 0.16, 0.12, 0.2), (-0.1, -0.2, 0.12, 0.1, 0.1), (0.1, -0.16, 0.14, 0.18, 0.32), (0.31, -0.2, 0.12, 0.1, 0.14), (-0.28, 0.14, 0.2, 0.14, 0.09), (0.0, 0.16, 0.16, 0.1, 0.15), (0.28, 0.14, 0.18, 0.14, 0.07))):
        p.box("auto_white_matt" if k != 2 else "auto_orange", x - w / 2, 0.03, z - d / 2, x + w / 2, 0.03 + h, z + d / 2)


# ---- stages ------------------------------------------------------------------------------------------

def stage(K):
    p = K.part("auto_seats", tags="stage seat")                      # five folding seats of a hall: 2.65 wide
    seat_row(p, 5)
    p = K.part("auto_seats_4", tags="stage seat")
    seat_row(p, 4)
    p = K.part("auto_seats_desk", tags="stage seat class")           # five seats with writing tablets
    seat_row(p, 5, pitch=0.56, tablet=True)
    p = K.part("auto_seats_tip", tags="stage seat")                  # four plain shells on a beam, for small stages
    for i in range(4):
        x = -0.78 + 0.52 * i
        p.box("fabric_tint", x - 0.22, 0.42, -0.2, x + 0.22, 0.48, 0.22)
        with p.at(x, 0.48, -0.19, rx=-10):
            p.box("fabric_tint", -0.22, 0, -0.03, 0.22, 0.38, 0.02)
    p.box("steel_dark", -1.0, 0.34, -0.05, 1.0, 0.4, 0.05)
    for x in (-0.8, 0.8):
        p.box("steel_dark", x - 0.03, 0, -0.2, x + 0.03, 0.36, 0.2)
    p.far.box("fabric_tint", -1.0, 0.4, -0.2, 1.0, 0.48, 0.22)
    p.far.sheet("fabric_tint", (-1.0, 0.48, -0.2), (1.0, 0.48, -0.2), (1.0, 0.85, -0.27), (-1.0, 0.85, -0.27))
    p.solid(-1.04, -0.28, 1.04, 0.24, 0.86)
    p = K.part("auto_truss", "ceiling", tags="stage light")          # 3 m of box truss with four lamps, 0.6 under the hook
    for y in (-0.6, -0.9):
        for z in (-0.15, 0.15):
            p.rod("aluminium", (-1.5, y, z), (1.5, y, z), 0.024, 5)
    for k in range(6):
        x = -1.5 + k * 0.5
        for z in (-0.15, 0.15):
            p.rod("aluminium", (x, -0.9, z), (x + 0.5, -0.6, z), 0.012, 3)
        p.rod("aluminium", (x, -0.6, -0.15), (x + 0.5, -0.6, 0.15), 0.012, 3)
    for x in (-1.2, 1.2):
        p.rod("steel_dark", (x, 0, 0), (x, -0.6, 0), 0.01, 3)
    for k, c in enumerate(("auto_spot_amber", "auto_spot_red", "auto_spot_blue", "auto_spot_amber")):
        with p.at(-1.05 + k * 0.7, -1.05, 0, rx=24, rz=(-1) ** k * 10):
            p.cyl("plastic_black", 0, 0, -0.32, 0.0, 0.11, 0.07, n=7)
            p.cyl(c, 0, 0, -0.325, -0.321, 0.1, n=7)
    p.light(-0.7, -1.4, 0.1, 0.8)
    p.light(0.7, -1.4, 0.1, 0.8)
    for y in (-0.6, -0.9):
        p.far.box("aluminium", -1.5, y - 0.02, -0.15, 1.5, y + 0.02, 0.15)
    p.far.box("plastic_black", -1.2, -1.35, -0.1, 1.2, -1.05, 0.1)
    p = K.part("auto_mirrorball", "ceiling", tags="stage light")
    p.rod("steel_dark", (0, 0, 0), (0, -0.6, 0), 0.012, 4)
    p.lathe("chrome", 0, 0, [(0, -1.2), (0.2, -1.12), (0.3, -0.9), (0.2, -0.68), (0, -0.6)], 10)
    p = K.part("auto_speakers", tags="stage sound")                  # a stack: two bass boxes and a top
    for k in range(2):
        p.box("plastic_black", -0.45, k * 0.62, -0.35, 0.45, 0.6 + k * 0.62, 0.35)
        p.rod("steel_dark", (0, 0.3 + k * 0.62, 0.35), (0, 0.3 + k * 0.62, 0.362), 0.22, 9, True)
    p.box("plastic_black", -0.32, 1.24, -0.3, 0.32, 2.0, 0.3)
    p.rod("steel_dark", (0, 1.45, 0.3), (0, 1.45, 0.31), 0.14, 8, True)
    p.box("steel_dark", -0.2, 1.7, 0.3, 0.2, 1.88, 0.31, "-z")
    p.solid(-0.45, -0.35, 0.45, 0.35, 2.0)
    p = K.part("auto_amp", tags="stage sound")
    p.box("plastic_black", -0.33, 0, -0.16, 0.33, 0.6, 0.16)
    p.quad("fabric_grey", (-0.3, 0.04, 0.161), (0.3, 0.04, 0.161), (0.3, 0.46, 0.161), (-0.3, 0.46, 0.161))
    p.quad("steel", (-0.3, 0.49, 0.161), (0.3, 0.49, 0.161), (0.3, 0.57, 0.161), (-0.3, 0.57, 0.161))
    p.solid(-0.33, -0.16, 0.33, 0.16, 0.6)
    p = K.part("auto_flightcase", tags="stage store")
    p.box("#33363B", -0.55, 0.12, -0.35, 0.55, 0.85, 0.35)
    for y in (0.12, 0.5, 0.82):
        p.box("aluminium", -0.56, y, -0.36, 0.56, y + 0.035, 0.36, "-y" if y < 0.2 else "")
    for x in (-0.54, 0.52):
        for z in (-0.35, 0.33):
            p.box("aluminium", x, 0.12, z, x + 0.03, 0.855, z + 0.03)
    for x in (-0.42, 0.42):
        for z in (-0.25, 0.25):
            p.cyl("auto_tyre", x, z, 0, 0.12, 0.05, n=6)
    p.solid(-0.56, -0.36, 0.56, 0.36, 0.86)
    p = K.part("auto_chairs_stacked", tags="stage store seat")       # eight chairs on one another
    for x in (-0.2, 0.2):
        for z in (-0.18, 0.18):
            p.rod("chrome", (x, 0, z), (x, 0.44, z), 0.012, 4)
    for k in range(8):
        p.box("fabric_tint", -0.22, 0.44 + k * 0.075, -0.2 + k * 0.012, 0.22, 0.48 + k * 0.075, 0.21 + k * 0.012)
        with p.at(0, 0.48 + k * 0.075, -0.19 + k * 0.012, rx=-10):
            p.quad("fabric_tint", (-0.21, 0, 0), (0.21, 0, 0), (0.21, 0.38, 0), (-0.21, 0.38, 0))
            p.quad("fabric_tint", (0.21, 0, -0.01), (-0.21, 0, -0.01), (-0.21, 0.38, -0.01), (0.21, 0.38, -0.01))
    p.solid(-0.24, -0.28, 0.24, 0.32, 1.35)
    p = K.part("auto_mirror_bulbs", "wall", tags="stage dressing")   # dressing-room place: shelf, mirror, bulbs, 1.1 wide
    p.box("laminate_white", -0.55, 0.72, 0, 0.55, 0.76, 0.45, "-z")
    for x in (-0.52, 0.52):
        p.box("laminate_white", x - 0.02, 0, 0, x + 0.02, 0.72, 0.42, "-z")
    p.box("oak", -0.48, 0.95, 0.0, 0.48, 1.75, 0.03, "-z")
    p.quad("mirror", (-0.36, 1.0, 0.032), (0.36, 1.0, 0.032), (0.36, 1.7, 0.032), (-0.36, 1.7, 0.032))
    for s in (-1, 1):
        for k in range(4):
            ball(p, "lamp_warm", s * 0.42, 1.06 + k * 0.19, 0.06, 0.035, 6)
    p.light(0, 1.4, 0.3, 0.7)
    p.cyl("plastic_white", -0.3, 0.2, 0.76, 0.86, 0.04, n=6)
    p.box("auto_petal_tint", 0.12, 0.76, 0.12, 0.32, 0.8, 0.26)
    p.solid(-0.55, 0, 0.55, 0.45, 0.78)
    p = K.part("auto_rail_crowd", tags="stage")                      # 2 m of barrier before a stage
    p.rod("aluminium", (-1, 1.1, 0), (1, 1.1, 0), 0.025, 5)
    for k in range(8):
        p.rod("aluminium", (-0.95 + k * 0.27, 0.05, 0), (-0.95 + k * 0.27, 1.1, 0), 0.012, 4)
    p.box("aluminium", -1, 0, -0.03, 1, 0.05, 0.4)
    p.solid(-1.0, -0.06, 1.0, 0.1, 1.1)


# ---- offices -----------------------------------------------------------------------------------------

def office(K):
    p = K.part("auto_desks", tags="office desk")                     # four places round a low screen, 2.8 x 1.6
    for x in (-1.36, 0, 1.36):
        p.box("steel_dark", x - 0.025, 0, -0.76, x + 0.025, 0.71, 0.76)
    p.box("auto_wood_tint", -1.4, 0.71, -0.8, 1.4, 0.74, 0.8)
    p.box("fabric_tint2", -1.38, 0.74, -0.015, 1.38, 1.14, 0.015)
    for x in (-0.7, 0.7):
        for s in (-1, 1):
            with p.at(x, 0.74, s * 0.3, ry=0 if s > 0 else 180):
                p.box("plastic_black", -0.27, 0.12, -0.02, 0.27, 0.45, 0.01)
                p.quad("screen", (-0.255, 0.135, 0.011), (0.255, 0.135, 0.011), (0.255, 0.435, 0.011), (-0.255, 0.435, 0.011))
                p.box("plastic_black", -0.03, 0, -0.05, 0.03, 0.14, -0.02)
                p.box("plastic_black", -0.11, 0, -0.1, 0.11, 0.012, 0.04)
                p.box("plastic_grey", -0.22, 0, 0.2, 0.18, 0.018, 0.33)
    for x, z, m in ((-1.15, 0.45, "auto_red"), (0.25, 0.5, "auto_mustard"), (1.2, -0.4, "auto_teal"), (-0.2, -0.45, "plastic_white")):
        p.cyl(m, x, z, 0.74, 0.83, 0.04, n=7)
    p.box("paper", 0.95, 0.74, 0.3, 1.2, 0.77, 0.62)
    p.box("paper", -1.25, 0.74, -0.65, -1.02, 0.76, -0.35)
    p.far.box("auto_wood_tint", -1.4, 0.7, -0.8, 1.4, 0.74, 0.8)
    p.far.box("fabric_tint2", -1.38, 0.74, -0.03, 1.38, 1.14, 0.03)
    for s in (-1, 1):
        p.far.box("plastic_black", -0.97, 0.85, s * 0.3 - 0.02, 0.97, 1.18, s * 0.3 + 0.02)
    p.solid(-1.4, -0.8, 1.4, 0.8, 1.15)
    p = K.part("auto_booth", tags="office booth")                    # telephone booth: three walls, a seat, a shelf
    for x in (-0.52, 0.52):
        p.box("auto_wood_tint", x - 0.03, 0, -0.5, x + 0.03, 2.2, 0.5)
    p.box("auto_wood_tint", -0.49, 0, -0.5, 0.49, 2.2, -0.45)
    p.box("auto_wood_tint", -0.55, 2.2, -0.5, 0.55, 2.27, 0.5)
    p.box("fabric_tint2", -0.49, 0.4, -0.45, 0.49, 0.5, -0.05)
    p.box("fabric_tint2", -0.49, 0.5, -0.45, 0.49, 1.6, -0.4)
    p.box("oak", 0.18, 0.9, -0.05, 0.49, 0.93, 0.35)
    p.box("lamp_white", -0.2, 2.18, -0.1, 0.2, 2.2, 0.1, "+y")
    p.light(0, 2.0, 0.2, 0.3)
    p.solid(-0.55, -0.5, -0.49, 0.5, 2.2)
    p.solid(0.49, -0.5, 0.55, 0.5, 2.2)
    p.solid(-0.49, -0.5, 0.49, -0.05, 2.2)
    p = K.part("auto_panel", tags="office screen")                   # standing screen 1.6 x 1.6
    p.box("fabric_tint", -0.8, 0.06, -0.025, 0.8, 1.6, 0.025)
    for x in (-0.7, 0.7):
        p.box("steel_dark", x - 0.03, 0, -0.22, x + 0.03, 0.06, 0.22)
    p.solid(-0.8, -0.05, 0.8, 0.05, 1.6)
    p = K.part("auto_chair_tablet", tags="class chair")              # chair with a writing tablet, looks to +z
    for x in (-0.2, 0.2):
        for z in (-0.2, 0.2):
            p.rod("steel_dark", (x, 0, z * 1.1), (x * 0.9, 0.44, z), 0.012, 4)
    p.box("fabric_tint", -0.23, 0.44, -0.22, 0.23, 0.47, 0.22)
    with p.at(0, 0.5, -0.21, rx=-10):
        p.box("fabric_tint", -0.22, 0.05, -0.015, 0.22, 0.38, 0.015)
        p.rod("steel_dark", (-0.18, -0.05, -0.02), (-0.18, 0.3, -0.02), 0.01, 3)
        p.rod("steel_dark", (0.18, -0.05, -0.02), (0.18, 0.3, -0.02), 0.01, 3)
    p.rod("steel_dark", (-0.24, 0.45, -0.1), (-0.27, 0.68, 0.1), 0.012, 4)
    p.slab("laminate_grey", [(-0.33, 0.68), (0.12, 0.68), (0.12, 0.7), (-0.33, 0.7)], 0.08, 0.36)
    p.far.box("fabric_tint", -0.23, 0.42, -0.22, 0.23, 0.47, 0.22)
    p.far.quad("fabric_tint", (-0.22, 0.5, -0.22), (0.22, 0.5, -0.22), (0.22, 0.88, -0.28), (-0.22, 0.88, -0.28))
    p.far.quad("fabric_tint", (0.22, 0.5, -0.23), (-0.22, 0.5, -0.23), (-0.22, 0.88, -0.29), (0.22, 0.88, -0.29))
    p.far.quad("laminate_grey", (-0.33, 0.7, 0.36), (0.12, 0.7, 0.36), (0.12, 0.7, 0.08), (-0.33, 0.7, 0.08))
    p.solid(-0.34, -0.29, 0.25, 0.37, 0.88)
    p = K.part("auto_seat_step", tags="lounge")                      # cushion for a stepped seat
    p.box("fabric_tint", -0.25, 0, -0.25, 0.25, 0.07, 0.25)
    p = K.part("auto_rug_field", tags="rug")                         # plain rug 3.6 x 2.4
    p.box("fabric_tint", -1.8, 0, -1.2, 1.8, 0.012, 1.2)
    p.quad("fabric_tint2", (-1.5, 0.013, 0.9), (0.4, 0.013, 0.9), (0.4, 0.013, -0.9), (-1.5, 0.013, -0.9))
