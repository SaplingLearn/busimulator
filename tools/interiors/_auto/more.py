"""Light furniture for large floors: what stands there by the dozen, with 20 to 200 triangles a piece, so that a floor of
4,000 m2 can be full and stay under the limit. Generic things of our own drawing; no makers, no lettering."""
import math

from .._materials import M
from .parts import ball, far_box, legs, seat_row

MATERIALS = {
    "auto_rooflight": M("#DCE8EE", "glass", 0.6, glow=0.9, glow_on="day"), "auto_led": M("#F4F6F2", glow=1.0), "auto_led_warm": M("#FFE9C4", glow=1.0),
    "auto_cloth_red": M("#A4473D", "fabric"), "auto_cloth_blue": M("#41607E", "fabric"), "auto_cloth_green": M("#5B7A5A", "fabric"), "auto_cloth_ochre": M("#C08B35", "fabric"),
    "auto_cloth_grey": M("#80858A", "fabric"), "auto_cloth_dark": M("#34383E", "fabric"), "auto_cloth_pale": M("#D8CFBC", "fabric"), "auto_card": M("#B98C58"), "auto_card_dark": M("#A47A4B"),
    "auto_felt": M("#8C8F8A", "fabric"), "auto_drape": M("#1B1B1E", "fabric"), "auto_drape_red": M("#6E2328", "fabric"), "auto_foam": M("#3A3D42", "fabric"), "auto_duct": M("#B9BEC0", "metal", gloss=0.45),
    "auto_duct_white": M("#E3E2DC", gloss=0.2), "auto_pipe_red": M("#A33A30", gloss=0.3), "auto_pipe_copper": M("#B4744C", gloss=0.55), "auto_mat_blue": M("#3E6A94", "fabric"), "auto_mat_red": M("#A33E36", "fabric"),
    "auto_pan": M("#C9CCCB", "metal", gloss=0.5), "auto_soap": M("#7FA9B8", gloss=0.4), "auto_water": M("#6E9BB0", gloss=0.9), "auto_enamel": M("#E9E7DF", gloss=0.5), "auto_dark_red": M("#5A1E1A", "plaster"),
    "auto_safelight": M("#D8301E", glow=1.0), "auto_grass": M("#6E8F4E", "carpet"), "auto_wine": M("#5B2530", "wood", gloss=0.3), "auto_stainless": M("#BFC3C4", "metal", gloss=0.5),
}
SPINES = ("auto_drum", "auto_red", "auto_mustard", "plastic_white", "auto_moss", "plastic_black", "auto_card")


def box4(p, mat, x, z, w, d, y0, y1, skip=""):
    p.box(mat, x - w / 2, y0, z - d / 2, x + w / 2, y1, z + d / 2, skip)


def four(p, mat, w, d, h, t=0.03):
    """Four legs as crossed sheets seen from every side: 16 triangles."""
    for x in (-1, 1):
        for z in (-1, 1):
            a, b = x * (w / 2 - t / 2), z * (d / 2 - t / 2)
            p.box(mat, a - t / 2, 0, b - t / 2, a + t / 2, h, b + t / 2, "+y")


def screen(p, x, y, z, w=0.56, h=0.33, ry=0, stand=True):
    with p.at(x, y, z, ry=ry):
        if stand:
            p.box("plastic_black", -0.09, 0, -0.08, 0.09, 0.012, 0.06, "-y")
            p.box("plastic_black", -0.02, 0.01, -0.03, 0.02, 0.14, -0.01, "-y+y")
        p.box("plastic_black", -w / 2, 0.1, -0.02, w / 2, 0.1 + h, 0.008, "+z")
        p.quad("screen", (-w / 2, 0.1, 0.008), (w / 2, 0.1, 0.008), (w / 2, 0.1 + h, 0.008), (-w / 2, 0.1 + h, 0.008))


def parts(K):
    chairs(K)
    desks(K)
    shelves(K)
    walls(K)
    lamps(K)
    wet(K)
    things(K)
    trade(K)
    sales(K)
    kitchen(K)


# ---- to sit on -------------------------------------------------------------------------------------

def chairs(K):
    p = K.part("auto_chair", tags="office chair")                    # on castors
    for a in (0, 90):
        with p.at(ry=a + 20):
            p.box("plastic_black", -0.27, 0.04, -0.025, 0.27, 0.08, 0.025, "-y")
    p.box("steel_dark", -0.025, 0.08, -0.025, 0.025, 0.43, 0.025, "-y+y")
    p.box("fabric_tint", -0.24, 0.43, -0.22, 0.24, 0.5, 0.25)
    with p.at(0, 0.54, -0.22, rx=-9):
        p.box("fabric_tint", -0.21, 0, -0.03, 0.21, 0.48, 0.025)
    for x in (-0.27, 0.27):
        p.box("plastic_black", x - 0.02, 0.66, -0.16, x + 0.02, 0.69, 0.1)
    p.far.box("fabric_tint", -0.24, 0.4, -0.22, 0.24, 0.5, 0.25, "-y")
    p.far.box("fabric_tint", -0.21, 0.5, -0.3, 0.21, 1.0, -0.22, "-y")
    p.solid(-0.28, -0.3, 0.28, 0.28, 0.98)
    p = K.part("auto_shell", tags="chair")                           # plain chair on four legs
    four(p, "steel_dark", 0.42, 0.42, 0.44, 0.022)
    p.box("fabric_tint", -0.22, 0.44, -0.21, 0.22, 0.47, 0.22)
    with p.at(0, 0.47, -0.2, rx=-10):
        p.box("fabric_tint", -0.21, 0.04, -0.014, 0.21, 0.38, 0.014, "-y")
    p.far.box("fabric_tint", -0.22, 0.42, -0.21, 0.22, 0.47, 0.22, "-y")
    p.far.sheet("fabric_tint", (-0.21, 0.48, -0.21), (0.21, 0.48, -0.21), (0.21, 0.86, -0.27), (-0.21, 0.86, -0.27))
    p.solid(-0.23, -0.28, 0.23, 0.23, 0.86)
    p = K.part("auto_woodchair", tags="chair")                       # wooden, two rails
    four(p, "auto_wood_tint", 0.41, 0.41, 0.44, 0.032)
    p.box("auto_wood_tint", -0.21, 0.44, -0.2, 0.21, 0.47, 0.21)
    for x in (-0.19, 0.19):
        p.rod("auto_wood_tint", (x, 0.44, -0.19), (x, 0.88, -0.25), 0.016, 4)
    for y, z in ((0.62, -0.213), (0.8, -0.24)):
        p.box("auto_wood_tint", -0.19, y, z - 0.012, 0.19, y + 0.08, z + 0.012)
    p.far.box("auto_wood_tint", -0.21, 0.41, -0.2, 0.21, 0.47, 0.21, "-y")
    p.far.sheet("auto_wood_tint", (-0.2, 0.6, -0.21), (0.2, 0.6, -0.21), (0.2, 0.88, -0.25), (-0.2, 0.88, -0.25))
    p.solid(-0.22, -0.27, 0.22, 0.22, 0.88)
    p = K.part("auto_stool", tags="stool")
    p.cyl("auto_wood_tint", 0, 0, 0.6, 0.65, 0.17, n=8)
    for x, z in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
        p.rod("steel_dark", (x * 0.15, 0, z * 0.15), (x * 0.1, 0.61, z * 0.1), 0.012, 3)
    p.solid(-0.17, -0.17, 0.17, 0.17, 0.65)
    p = K.part("auto_stool_high", tags="stool bar")
    p.cyl("fabric_tint", 0, 0, 0.7, 0.76, 0.18, n=8)
    p.cyl("chrome", 0, 0, 0.02, 0.7, 0.025, n=5, caps=False)
    p.cyl("chrome", 0, 0, 0, 0.02, 0.2, n=8)
    p.solid(-0.18, -0.18, 0.18, 0.18, 0.76)
    for name, w, n in (("auto_sofa", 1.95, 3), ("auto_sofa_2", 1.4, 2), ("auto_armchair", 0.78, 1)):
        p = K.part(name, tags="lounge sofa")
        p.box("steel_dark", -w / 2 + 0.05, 0, -0.32, w / 2 - 0.05, 0.1, 0.32, "+y")
        p.box("fabric_tint", -w / 2, 0.1, -0.4, w / 2, 0.28, 0.4, "-y")
        for k in range(n):
            x0 = -w / 2 + 0.14 + (w - 0.28) * k / n
            x1 = x0 + (w - 0.28) / n - 0.012
            p.box("fabric_tint", x0, 0.28, -0.24, x1, 0.43, 0.39, "-y")
            with p.at(0, 0.42, -0.22, rx=-10):
                p.box("fabric_tint", x0, 0, -0.1, x1, 0.4, 0.04, "-y-z")
        p.box("fabric_tint", -w / 2, 0.28, -0.42, w / 2, 0.78, -0.3, "-y")
        for s in (-1, 1):
            p.box("fabric_tint", s * w / 2 - (0.14 if s > 0 else 0), 0.28, -0.4, s * w / 2 + (0.14 if s < 0 else 0), 0.58, 0.4, "-y")
        p.far.box("fabric_tint", -w / 2, 0.05, -0.4, w / 2, 0.43, 0.4, "-y")
        p.far.box("fabric_tint", -w / 2, 0.43, -0.42, w / 2, 0.8, -0.25, "-y")
        p.solid(-w / 2, -0.42, w / 2, 0.4, 0.8)
    p = K.part("auto_bench", tags="bench")                           # 1.6 m, for halls and corridors
    p.box("auto_wood_tint", -0.8, 0.41, -0.2, 0.8, 0.46, 0.2)
    for x in (-0.65, 0.65):
        p.box("steel_dark", x - 0.03, 0, -0.17, x + 0.03, 0.41, 0.17, "+y")
    p.solid(-0.8, -0.2, 0.8, 0.2, 0.46)
    p = K.part("auto_seats_3", tags="stage seat")
    seat_row(p, 3)
    p = K.part("auto_pouf", tags="lounge")
    p.cyl("fabric_tint", 0, 0, 0, 0.42, 0.25, n=10)
    p.solid(-0.25, -0.25, 0.25, 0.25, 0.42)


# ---- desks and tables ------------------------------------------------------------------------------

def desks(K):
    p = K.part("auto_desk", tags="office desk")                      # 1.5 x 0.75 with its screen; one sits at +z
    p.box("auto_wood_tint", -0.75, 0.71, -0.375, 0.75, 0.74, 0.375)
    for x in (-0.71, 0.71):
        p.box("steel_dark", x - 0.02, 0, -0.34, x + 0.02, 0.71, 0.34, "+y")
    p.box("laminate_grey", 0.3, 0.12, -0.3, 0.68, 0.68, 0.3, "+y")
    p.box("steel", 0.42, 0.55, 0.3, 0.56, 0.565, 0.315, "-z")
    p.box("steel", 0.42, 0.36, 0.3, 0.56, 0.375, 0.315, "-z")
    screen(p, -0.05, 0.74, -0.14)
    p.box("plastic_grey", -0.28, 0.74, 0.1, 0.14, 0.757, 0.23, "-y")
    p.box("paper", 0.36, 0.74, -0.05, 0.58, 0.755, 0.25, "-y")
    p.cyl("auto_petal_tint", -0.55, -0.1, 0.74, 0.83, 0.038, n=6)
    p.box("auto_drum", -0.7, 0.74, 0.02, -0.5, 0.79, 0.28, "-y")
    f = p.far
    f.box("auto_wood_tint", -0.75, 0.7, -0.375, 0.75, 0.74, 0.375)
    f.box("laminate_grey", 0.3, 0.1, -0.3, 0.68, 0.7, 0.3, "+y-y")
    f.box("plastic_black", -0.33, 0.84, -0.16, 0.23, 1.17, -0.13, "-y")
    p.solid(-0.75, -0.375, 0.75, 0.375, 0.75)
    p = K.part("auto_desk_l", tags="office desk")                    # with a wing to the left of the sitter and a lamp
    p.box("auto_wood_tint", -0.85, 0.71, -0.4, 0.85, 0.74, 0.4)
    p.box("auto_wood_tint", 0.35, 0.71, 0.4, 0.85, 0.74, 1.3)
    p.box("auto_wood_tint", -0.83, 0.08, -0.38, 0.83, 0.71, -0.35, "+y")
    p.box("auto_wood_tint", -0.83, 0, -0.35, -0.79, 0.71, 0.36, "+y")
    p.box("auto_wood_tint", 0.42, 0, 0.8, 0.83, 0.71, 1.28, "+y")
    screen(p, 0.0, 0.74, -0.2)
    screen(p, 0.55, 0.74, -0.1, ry=-28)
    p.box("plastic_grey", -0.22, 0.74, 0.08, 0.2, 0.757, 0.21, "-y")
    p.box("plastic_black", -0.7, 0.74, -0.15, -0.5, 0.8, 0.08, "-y")
    for k in range(3):
        p.box(SPINES[k * 2], 0.45, 0.74 + k * 0.04, 0.72 + 0.02 * k, 0.7, 0.775 + k * 0.04, 1.05, "-y")
    p.far.box("auto_wood_tint", -0.85, 0.08, -0.4, 0.85, 0.74, 0.0)
    p.far.box("auto_wood_tint", 0.35, 0.7, 0.0, 0.85, 0.74, 1.3)
    p.far.box("plastic_black", -0.3, 0.84, -0.22, 0.3, 1.16, -0.19, "-y")
    p.solid(-0.85, -0.4, 0.85, 0.4, 0.75)
    p.solid(0.35, 0.4, 0.85, 1.3, 0.75)
    p = K.part("auto_table_class", tags="class table")               # 1.5 x 0.55, two places
    p.box("auto_wood_tint", -0.75, 0.71, -0.275, 0.75, 0.74, 0.275)
    for x in (-0.68, 0.68):
        p.box("steel_dark", x - 0.02, 0, -0.02, x + 0.02, 0.71, 0.02, "-y+y")
        p.box("steel_dark", x - 0.025, 0, -0.25, x + 0.025, 0.04, 0.25, "-y")
    p.solid(-0.75, -0.275, 0.75, 0.275, 0.74)
    p.far.box("auto_wood_tint", -0.75, 0.7, -0.275, 0.75, 0.74, 0.275)
    p = K.part("auto_table_pc", tags="class desk computer")          # 1.6 x 0.7, two screens
    p.box("auto_wood_tint", -0.8, 0.71, -0.35, 0.8, 0.74, 0.35)
    for x in (-0.76, 0.76):
        p.box("steel_dark", x - 0.02, 0, -0.32, x + 0.02, 0.71, 0.32, "+y")
    p.box("steel_dark", -0.74, 0.35, -0.33, 0.74, 0.68, -0.31)
    for x in (-0.4, 0.4):
        screen(p, x, 0.74, -0.16)
        p.box("plastic_grey", x - 0.21, 0.74, 0.08, x + 0.15, 0.757, 0.21, "-y")
    p.far.box("auto_wood_tint", -0.8, 0.7, -0.35, 0.8, 0.74, 0.35)
    p.far.box("plastic_black", -0.68, 0.84, -0.18, 0.68, 1.17, -0.15, "-y")
    p.solid(-0.8, -0.35, 0.8, 0.35, 0.75)
    for name, w, d in (("auto_table_meet", 2.4, 1.1), ("auto_table_long", 3.6, 1.2), ("auto_table_small", 1.4, 0.8)):
        p = K.part(name, tags="table")
        p.box("auto_wood_tint", -w / 2, 0.7, -d / 2, w / 2, 0.74, d / 2)
        for x in (-1, 1):
            x *= w / 2 - 0.35 if w > 2 else w / 2 - 0.15
            p.box("steel_dark", x - 0.04, 0.03, -0.05, x + 0.04, 0.7, 0.05, "-y+y")
            p.box("steel_dark", x - 0.04, 0, -d / 2 + 0.15, x + 0.04, 0.04, d / 2 - 0.15, "-y")
        if w > 2:
            p.box("plastic_black", -0.2, 0.741, -0.07, 0.2, 0.76, 0.07, "-y")
        p.solid(-w / 2, -d / 2, w / 2, d / 2, 0.75)
        p.far.box("auto_wood_tint", -w / 2, 0.69, -d / 2, w / 2, 0.74, d / 2)
    # what lies before a seat; the edge of the table at +z, the origin on the top
    p = K.part("auto_laid_work", tags="table-top")
    p.box("aluminium", -0.16, 0, -0.1, 0.16, 0.016, 0.12, "-y")
    p.quad("plastic_black", (-0.13, 0.017, 0.05), (0.13, 0.017, 0.05), (0.13, 0.017, -0.08), (-0.13, 0.017, -0.08))
    with p.at(0, 0.016, -0.1, rx=-16):
        p.box("aluminium", -0.16, 0, -0.008, 0.16, 0.21, 0, "-y")
        p.quad("screen", (-0.145, 0.015, 0.002), (0.145, 0.015, 0.002), (0.145, 0.195, 0.002), (-0.145, 0.195, 0.002))
    p.quad("paper", (0.22, 0.004, 0.12), (0.42, 0.004, 0.09), (0.38, 0.004, -0.18), (0.18, 0.004, -0.15))
    p.cyl("auto_orange", -0.27, -0.05, 0, 0.09, 0.036, n=6)
    p = K.part("auto_laid_cafe", tags="table-top")
    p.cyl("plastic_white", 0, 0.02, 0, 0.012, 0.075, n=8)
    p.cyl("plastic_white", 0, 0.02, 0.012, 0.07, 0.03, 0.042, n=7)
    p.cyl("auto_petal_tint", 0.2, -0.04, 0, 0.014, 0.1, n=8)
    p.cyl("auto_card", 0.2, -0.04, 0.014, 0.055, 0.05, 0.035, n=6)
    p.quad("paper", (-0.26, 0.003, 0.1), (-0.12, 0.003, 0.1), (-0.12, 0.003, -0.06), (-0.26, 0.003, -0.06))
    p = K.part("auto_laid_books", tags="table-top")
    for k, (m, a) in enumerate((("exit_red", 8), ("auto_screen_lit", -6), ("exit_green", 14))):
        with p.at(-0.28, 0.035 * k, -0.06, ry=a):
            p.box(m, -0.1, 0, -0.14, 0.1, 0.034, 0.14, "-y")
    for s in (-1, 1):
        p.quad("paper", (min(0, 0.17 * s) + 0.08, 0.02, 0.12), (max(0, 0.17 * s) + 0.08, 0.02, 0.12), (max(0, 0.17 * s) + 0.08, 0.02, -0.12), (min(0, 0.17 * s) + 0.08, 0.02, -0.12))
    p.box("auto_wood_tint", -0.1, 0, -0.13, 0.26, 0.018, 0.13, "-y")
    p.rod("auto_yellow", (0.32, 0.006, 0.08), (0.36, 0.006, -0.08), 0.006, 4)
    p = K.part("auto_laid_phones", tags="table-top shop")            # small devices on stands and a flat one, 1.1 wide
    for k, x in enumerate((-0.44, -0.18, 0.08)):
        p.box("plastic_white", x - 0.05, 0, -0.03, x + 0.05, 0.03, 0.05, "-y")
        with p.at(x, 0.03, 0.0, rx=-25):
            p.box("plastic_black", -0.045, 0, -0.008, 0.045, 0.15, 0, "-y")
            p.quad(("auto_screen_lit", "screen", "auto_soap")[k], (-0.038, 0.01, 0.002), (0.038, 0.01, 0.002), (0.038, 0.14, 0.002), (-0.038, 0.14, 0.002))
    with p.at(0.4, 0, 0.02, ry=-8):
        p.box("aluminium", -0.15, 0, -0.1, 0.15, 0.014, 0.12, "-y")
        with p.at(0, 0.014, -0.1, rx=-14):
            p.box("aluminium", -0.15, 0, -0.008, 0.15, 0.2, 0, "-y")
            p.quad("auto_screen_lit", (-0.135, 0.015, 0.002), (0.135, 0.015, 0.002), (0.135, 0.185, 0.002), (-0.135, 0.185, 0.002))
    p = K.part("auto_laid_mirror", tags="table-top shop")            # a mirror on a foot, a tray with spectacles
    p.cyl("steel_dark", -0.2, 0, 0, 0.015, 0.09, n=8)
    p.rod("steel_dark", (-0.2, 0.01, 0), (-0.2, 0.16, 0), 0.008, 4)
    p.box("mirror", -0.31, 0.14, -0.012, -0.09, 0.44, 0.012)
    p.box("auto_wood_tint", 0.02, 0, -0.12, 0.4, 0.02, 0.12, "-y")
    for k in range(3):
        for s in (-0.035, 0.035):
            p.box("plastic_black", 0.09 + 0.12 * k + s * 0.7 - 0.02, 0.021, -0.05, 0.09 + 0.12 * k + s * 0.7 + 0.02, 0.05, -0.04, "-y")
    p = K.part("auto_table_low", tags="lounge table")
    p.box("auto_wood_tint", -0.5, 0.34, -0.3, 0.5, 0.38, 0.3)
    four(p, "steel_dark", 0.9, 0.5, 0.34, 0.03)
    p.box("auto_petal_tint", -0.3, 0.38, -0.12, -0.05, 0.4, 0.2, "-y")
    p.box("paper", -0.27, 0.4, -0.1, -0.04, 0.41, 0.19, "-y")
    p.cyl("plastic_white", 0.25, 0.05, 0.38, 0.47, 0.035, n=6)
    p.solid(-0.5, -0.3, 0.5, 0.3, 0.4)
    p = K.part("auto_table_round", tags="table cafe")
    p.cyl("auto_wood_tint", 0, 0, 0.71, 0.74, 0.4, n=12)
    p.cyl("steel_dark", 0, 0, 0.02, 0.71, 0.035, n=6, caps=False)
    p.cyl("steel_dark", 0, 0, 0, 0.02, 0.26, n=8)
    p.far.cyl("auto_wood_tint", 0, 0, 0.7, 0.74, 0.4, n=7)
    p.solid(-0.34, -0.34, 0.34, 0.34, 0.74)
    p = K.part("auto_table_bench", tags="workshop table")            # work table with a shelf, 2.0 x 0.9, 0.9 high
    four(p, "steel_dark", 1.9, 0.8, 0.84, 0.06)
    p.box("auto_wood_tint", -1.0, 0.84, -0.45, 1.0, 0.9, 0.45)
    p.box("auto_wood_tint", -0.92, 0.22, -0.38, 0.92, 0.25, 0.38)
    p.box("auto_card", -0.7, 0.25, -0.25, -0.3, 0.52, 0.15, "-y")
    p.box("auto_drum", 0.1, 0.25, -0.2, 0.55, 0.45, 0.2, "-y")
    p.far.box("auto_wood_tint", -1.0, 0.8, -0.45, 1.0, 0.9, 0.45)
    p.solid(-1.0, -0.45, 1.0, 0.45, 0.9)
    p = K.part("auto_bench_electric", tags="workshop bench class")   # bench with a riser, sockets, instruments; one works at +z
    four(p, "laminate_grey", 1.7, 0.75, 0.86, 0.05)
    p.box("laminate_white", -0.9, 0.86, -0.4, 0.9, 0.9, 0.4)
    for x in (-0.86, 0.86):
        p.box("steel_dark", x - 0.02, 0.9, -0.38, x + 0.02, 1.5, -0.33, "-y+y")
    p.box("laminate_white", -0.9, 1.3, -0.4, 0.9, 1.33, -0.12)
    p.box("plastic_grey", -0.6, 1.33, -0.36, -0.15, 1.52, -0.14, "-y")
    p.quad("screen", (-0.57, 1.37, -0.139), (-0.34, 1.37, -0.139), (-0.34, 1.49, -0.139), (-0.57, 1.49, -0.139))
    p.box("plastic_black", 0.1, 1.33, -0.36, 0.42, 1.46, -0.14, "-y")
    p.quad("exit_red", (0.14, 1.37, -0.139), (0.3, 1.37, -0.139), (0.3, 1.42, -0.139), (0.14, 1.42, -0.139))
    p.box("auto_led", -0.8, 1.285, -0.2, 0.8, 1.3, -0.15, "+y")
    p.box("auto_moss", -0.35, 0.9, 0.0, 0.05, 0.905, 0.28, "-y")
    p.box("plastic_black", 0.35, 0.9, -0.05, 0.5, 1.0, 0.1, "-y")
    p.rod("auto_mustard", (0.42, 1.0, 0.02), (0.36, 1.1, 0.12), 0.012, 4)
    p.light(0, 1.25, 0, 0.35)
    p.far.box("laminate_white", -0.9, 0.84, -0.4, 0.9, 0.9, 0.4)
    p.far.box("laminate_white", -0.9, 1.28, -0.4, 0.9, 1.45, -0.12)
    p.solid(-0.9, -0.4, 0.9, 0.4, 0.95)
    p.solid(-0.9, -0.4, 0.9, -0.1, 1.5)
    p = K.part("auto_desk_teacher", tags="class desk")
    p.box("auto_wood_tint", -0.8, 0.72, -0.38, 0.8, 0.76, 0.38)
    p.box("auto_wood_tint", -0.78, 0.1, -0.36, 0.78, 0.72, -0.33, "+y")
    for x in (-0.77, 0.77):
        p.box("auto_wood_tint", x - 0.02, 0, -0.36, x + 0.02, 0.72, 0.36, "+y")
    p.box("plastic_black", 0.2, 0.76, -0.15, 0.55, 0.78, 0.1, "-y")
    p.quad("screen", (0.2, 0.78, -0.13), (0.55, 0.78, -0.13), (0.55, 1.0, -0.2), (0.2, 1.0, -0.2))
    p.quad("plastic_black", (0.55, 0.78, -0.135), (0.2, 0.78, -0.135), (0.2, 1.0, -0.205), (0.55, 1.0, -0.205))
    p.box("paper", -0.5, 0.76, -0.1, -0.28, 0.785, 0.2, "-y")
    p.solid(-0.8, -0.38, 0.8, 0.38, 0.78)
    p = K.part("auto_desk_draft", tags="studio table")               # sloping drawing table with a lamp
    p.box("steel_dark", -0.5, 0, -0.03, -0.44, 0.85, 0.03, "+y")
    p.box("steel_dark", 0.44, 0, -0.03, 0.5, 0.85, 0.03, "+y")
    for x in (-0.47, 0.47):
        p.box("steel_dark", x - 0.03, 0, -0.32, x + 0.03, 0.05, 0.32, "-y")
    with p.at(0, 0.86, 0, rx=18):
        p.box("auto_wood_tint", -0.65, 0, -0.42, 0.65, 0.03, 0.42)
        p.quad("paper", (-0.42, 0.032, 0.3), (0.42, 0.032, 0.3), (0.42, 0.032, -0.3), (-0.42, 0.032, -0.3))
        p.box("auto_wood_tint", -0.6, 0.032, 0.0, 0.5, 0.045, 0.05, "-y")
        p.quad("auto_petal_tint", (-0.1, 0.034, -0.02), (0.3, 0.034, -0.02), (0.3, 0.034, -0.25), (-0.1, 0.034, -0.25))
    p.rod("plastic_black", (-0.55, 0.95, -0.35), (-0.5, 1.35, -0.2), 0.012, 3)
    p.rod("plastic_black", (-0.5, 1.35, -0.2), (-0.25, 1.4, 0.0), 0.012, 3)
    p.cyl("auto_petal_tint", -0.23, 0.02, 1.33, 1.42, 0.07, 0.03, n=6)
    p.far.quad("paper", (-0.65, 0.75, 0.4), (0.65, 0.75, 0.4), (0.65, 1.0, -0.4), (-0.65, 1.0, -0.4))
    p.far.quad("auto_wood_tint", (0.65, 0.73, 0.4), (-0.65, 0.73, 0.4), (-0.65, 0.98, -0.4), (0.65, 0.98, -0.4))
    p.solid(-0.65, -0.4, 0.65, 0.4, 1.0)
    p = K.part("auto_counter", tags="shop counter")                  # 1.8 long, its front at +z
    p.box("auto_wood_tint", -0.9, 0.08, -0.3, 0.9, 0.95, 0.32, "+y-y")
    p.box("steel_dark", -0.88, 0, -0.28, 0.88, 0.08, 0.28, "+y-y")
    p.box("auto_paint_tint", -0.94, 0.95, -0.36, 0.94, 1.0, 0.38)
    for x in (-0.3, 0.3):
        p.box("steel_dark", x - 0.006, 0.12, 0.32, x + 0.006, 0.92, 0.326, "-z")
    p.solid(-0.94, -0.36, 0.94, 0.38, 1.0)
    p.far.box("auto_wood_tint", -0.92, 0, -0.33, 0.92, 1.0, 0.35)
    p = K.part("auto_till", tags="shop table-top")
    p.box("plastic_black", -0.18, 0, -0.18, 0.18, 0.1, 0.16, "-y")
    screen(p, 0.0, 0.05, -0.05, 0.34, 0.24)
    p.box("plastic_grey", 0.26, 0, 0.0, 0.36, 0.09, 0.16, "-y")
    p = K.part("auto_reception", tags="office counter")              # 2.8 m desk with a high front; one sits behind it, at -z
    p.box("auto_wood_tint", -1.4, 0, 0.18, 1.4, 1.1, 0.4, "+y")
    p.box("auto_paint_tint", -1.44, 1.1, 0.1, 1.44, 1.15, 0.45)
    p.box("auto_wood_tint", -1.4, 0.71, -0.45, 1.4, 0.74, 0.18, "+z")
    for x in (-1.38, 1.38):
        p.box("auto_wood_tint", x - 0.02, 0, -0.45, x + 0.02, 0.71, 0.18, "+y+z")
    p.box("auto_led_warm", -1.35, 0.06, 0.4, 1.35, 0.09, 0.41, "-z")
    screen(p, -0.6, 0.74, 0.0, ry=180)
    p.box("plastic_black", 0.4, 0.74, -0.2, 0.62, 0.8, 0.02, "-y")
    p.box("paper", 0.8, 0.74, -0.25, 1.05, 0.79, 0.08, "-y")
    p.lathe("auto_leaf", 1.15, 0.27, [(0.05, 1.15), (0.16, 1.32), (0.05, 1.5)], 6)
    p.solid(-1.44, -0.45, 1.44, 0.45, 1.15)
    p.far.box("auto_wood_tint", -1.42, 0, -0.45, 1.42, 1.13, 0.42)


# ---- shelves and cupboards -------------------------------------------------------------------------

def shelves(K):
    def rack(p, wood, w, h, n, fill, d=0.3):
        for x in (-w / 2, w / 2 - 0.02):
            p.box(wood, x, 0, 0, x + 0.02, h, d, "-z+y")
        p.box(wood, -w / 2, h, 0, w / 2, h + 0.025, d, "-z")
        p.quad(wood, (-w / 2, 0, 0.005), (w / 2, 0, 0.005), (w / 2, h, 0.005), (-w / 2, h, 0.005))
        for k in range(n):
            y = 0.08 + (h - 0.08) * k / n
            p.box(wood, -w / 2 + 0.02, y - 0.022, 0, w / 2 - 0.02, y, d - 0.01, "-z-x+x")
            fill(k, y, (h - 0.08) / n)

    p = K.part("auto_books", "wall", tags="shelf books")             # 0.95 wide, 2.1 high
    rack(p, "auto_wood_tint", 0.95, 2.1, 6, lambda k, y, g: (p.box("books", -0.44, y, 0.05, (-0.44, 0.2, 0.42, 0.05, 0.3, 0.42)[k] + 0.02 if k else 0.4, y + g * 0.72, 0.23, "-z-y"),
                                                            p.box(SPINES[k % 7], (0.45, 0.24, 0.44, 0.1, 0.34, 0.44)[k] - 0.02, y, 0.05, 0.44, y + g * 0.45, 0.22, "-z-y") if k in (1, 3, 4) else None))
    p.far.box("auto_wood_tint", -0.475, 0, 0, 0.475, 2.12, 0.2, "-z-y")
    for k in range(6):
        y = 0.08 + 2.02 * k / 6
        p.far.quad("books", (-0.45, y, 0.21), (0.42, y, 0.21), (0.42, y + 0.24, 0.21), (-0.45, y + 0.24, 0.21))
    p.solid(-0.475, 0, 0.475, 0.3, 2.1)
    p = K.part("auto_books_low", "wall", tags="shelf books")
    rack(p, "auto_wood_tint", 1.2, 1.0, 3, lambda k, y, g: (p.box("books", -0.57, y, 0.05, (0.2, 0.5, 0.05)[k], y + g * 0.75, 0.24, "-z-y"), p.box("auto_card", (0.28, 0.52, 0.2)[k], y, 0.05, 0.56, y + g * 0.6, 0.26, "-z-y") if k != 1 else None))
    p.box("auto_leaf_dark", 0.25, 1.03, 0.08, 0.45, 1.28, 0.24, "-y")
    p.solid(-0.6, 0, 0.6, 0.3, 1.02)
    p = K.part("auto_binders", "wall", tags="shelf office")          # binders and boxes, 1.0 wide
    rack(p, "laminate_grey", 1.0, 2.0, 5, lambda k, y, g: (p.box(SPINES[(k * 3) % 7], -0.47, y, 0.03, (0.0, 0.3, -0.1, 0.15, 0.35)[k], y + 0.31, 0.28, "-z-y"), p.box(SPINES[(k * 3 + 2) % 7], (0.04, 0.33, -0.05, 0.2, 0.38)[k], y, 0.03, 0.46, y + (0.2, 0.31, 0.26, 0.31, 0.2)[k], 0.28, "-z-y")), 0.34)
    p.solid(-0.5, 0, 0.5, 0.34, 2.0)
    p = K.part("auto_cupboard", "wall", tags="office store")         # two doors, 1.0 x 0.45 x 1.95
    p.box("auto_paint_tint", -0.5, 0.05, 0, 0.5, 1.95, 0.45, "-z-y")
    p.box("steel_dark", -0.48, 0, 0, 0.48, 0.05, 0.42, "-z+y")
    p.box("steel_dark", -0.004, 0.08, 0.45, 0.004, 1.92, 0.452, "-z")
    for x in (-0.05, 0.05):
        p.box("steel", x - 0.008, 0.95, 0.45, x + 0.008, 1.12, 0.475, "-z")
    p.solid(-0.5, 0, 0.5, 0.46, 1.95)
    p = K.part("auto_cupboard_low", "wall", tags="office store")     # sideboard 1.6 x 0.45 x 0.8
    p.box("auto_wood_tint", -0.8, 0.06, 0, 0.8, 0.8, 0.45, "-z-y")
    p.box("steel_dark", -0.77, 0, 0, 0.77, 0.06, 0.42, "-z+y")
    for x in (-0.4, 0.0, 0.4):
        p.box("steel_dark", x - 0.004, 0.08, 0.45, x + 0.004, 0.78, 0.452, "-z")
    for x in (-0.46, 0.06, 0.34, -0.06):
        p.box("steel", x - 0.006, 0.55, 0.45, x + 0.006, 0.7, 0.47, "-z")
    p.solid(-0.8, 0, 0.8, 0.46, 0.8)
    p = K.part("auto_files", "wall", tags="office store")            # three cabinets side by side, 1.35 wide
    for k in range(3):
        x = -0.45 + 0.45 * k
        p.box("auto_paint_tint", x - 0.22, 0, 0, x + 0.22, 1.32, 0.6, "-z")
        for j in range(4):
            p.box("steel_dark", x - 0.2, 0.04 + j * 0.32, 0.6, x + 0.2, 0.045 + j * 0.32, 0.602, "-z")
            p.box("steel", x - 0.06, 0.26 + j * 0.32, 0.6, x + 0.06, 0.275 + j * 0.32, 0.62, "-z")
    p.solid(-0.68, 0, 0.68, 0.62, 1.32)
    p = K.part("auto_rack", "wall", tags="store shelf")              # steel shelving with boxes, 1.3 x 0.5 x 2.1
    for x in (-0.63, 0.6):
        for z in (0.02, 0.45):
            p.box("steel_dark", x, 0, z, x + 0.03, 2.1, z + 0.03, "+y")
    for k in range(5):
        y = 0.12 + k * 0.45
        p.box("steel_dark", -0.63, y - 0.03, 0.02, 0.63, y, 0.48)
        x = -0.6
        for j in range(4 - (k + 1) % 2):
            w, h = (0.34, 0.24, 0.4, 0.28)[(j + k) % 4], (0.28, 0.2, 0.33, 0.16)[(j * 2 + k) % 4]
            if x + w > 0.6 or k == 4 and j > 1:
                break
            p.box(("auto_card", "plastic_grey", "auto_card_dark", "auto_drum", "laminate_white")[(j + 2 * k) % 5], x, y, 0.06, x + w - 0.03, y + h, 0.44, "-y-z")
            x += w
    f = p.far
    for k in range(5):
        f.box("auto_card" if k % 2 else "plastic_grey", -0.62, 0.1 + k * 0.45, 0.04, 0.5, 0.36 + k * 0.45, 0.46, "-z")
    p.solid(-0.65, 0, 0.65, 0.5, 2.1)
    p = K.part("auto_lockers", "wall", tags="store lockers")         # 1.2 wide, two rows of four doors
    p.box("auto_paint_tint", -0.6, 0.06, 0, 0.6, 1.86, 0.45, "-z-y")
    p.box("steel_dark", -0.6, 0, 0, 0.6, 0.06, 0.42, "-z+y")
    for k in range(1, 4):
        p.box("steel_dark", -0.6 + 0.3 * k - 0.005, 0.08, 0.45, -0.6 + 0.3 * k + 0.005, 1.84, 0.452, "-z")
    p.box("steel_dark", -0.58, 0.955, 0.45, 0.58, 0.965, 0.452, "-z")
    for k in range(4):
        for y in (0.6, 1.5):
            p.box("steel", -0.37 + 0.3 * k, y, 0.45, -0.345 + 0.3 * k, y + 0.09, 0.47, "-z")
    p.far.box("auto_paint_tint", -0.6, 0, 0, 0.6, 1.86, 0.45, "-z")
    p.solid(-0.6, 0, 0.6, 0.46, 1.86)
    p = K.part("auto_drawers_flat", tags="studio store")             # plan chest 1.2 x 0.85
    p.box("auto_wood_tint", -0.6, 0.06, -0.42, 0.6, 0.86, 0.42, "-y")
    p.box("steel_dark", -0.57, 0, -0.39, 0.57, 0.06, 0.39, "+y")
    for k in range(8):
        p.box("steel_dark", -0.58, 0.08 + 0.097 * k, 0.42, 0.58, 0.084 + 0.097 * k, 0.422, "-z")
        for x in (-0.3, 0.3):
            p.box("brass", x - 0.05, 0.12 + 0.097 * k, 0.42, x + 0.05, 0.135 + 0.097 * k, 0.435, "-z")
    p.quad("paper", (-0.4, 0.862, 0.3), (0.3, 0.862, 0.25), (0.3, 0.862, -0.25), (-0.42, 0.862, -0.22))
    p.far.box("auto_wood_tint", -0.6, 0, -0.42, 0.6, 0.86, 0.42)
    p.solid(-0.6, -0.42, 0.6, 0.43, 0.87)
    p = K.part("auto_rack_canvas", "wall", tags="studio store")      # paintings on edge in slots, 1.8 wide, two rows
    for x in (-0.9, 0.87):
        p.box("birch_ply", x, 0, 0, x + 0.03, 2.3, 0.75, "-z")
    for y in (0.1, 1.2, 2.27):
        p.box("birch_ply", -0.87, y, 0, 0.87, y + 0.03, 0.75, "-z-x+x")
    for r, y in enumerate((0.13, 1.23)):
        for i in range(9):
            x = -0.78 + i * 0.185
            if i % 3 == 2:
                p.box("birch_ply", x + 0.05, y, 0.02, x + 0.065, y + 1.03, 0.74, "-z-y+y")
            h = (0.9, 0.7, 1.0, 0.82, 0.6)[(i * 2 + r) % 5]
            p.box(("auto_canvas", "auto_cloth_blue", "auto_canvas", "auto_cloth_ochre", "auto_cloth_red")[(i + r * 2) % 5], x, y, 0.06, x + 0.035, y + h, 0.7 - 0.08 * (i % 3), "-z-y")
    p.far.box("birch_ply", -0.9, 0, 0, 0.9, 2.3, 0.7, "-z")
    p.solid(-0.9, 0, 0.9, 0.76, 2.3)
    p = K.part("auto_coats", "wall", tags="cloak")                   # hooks with coats and bags, 1.4 wide
    p.box("auto_wood_tint", -0.7, 1.62, 0, 0.7, 1.74, 0.025, "-z")
    for k in range(6):
        x = -0.58 + k * 0.232
        p.box("steel_dark", x - 0.01, 1.64, 0.025, x + 0.01, 1.68, 0.08, "-z")
        if k in (0, 1, 3, 4):
            c = ("auto_cloth_blue", "auto_cloth_dark", "", "auto_cloth_red", "auto_cloth_green")[k]
            p.prism(c, [(x - 0.17, 0.03), (x + 0.17, 0.03), (x + 0.12, 0.17), (x - 0.12, 0.17)], 0.75 + 0.1 * (k % 2), 1.4)
            p.quad(c, (x - 0.12, 1.4, 0.17), (x + 0.12, 1.4, 0.17), (x + 0.04, 1.64, 0.06), (x - 0.04, 1.64, 0.06))


# ---- on walls --------------------------------------------------------------------------------------

def walls(K):
    p = K.part("auto_board", "wall", tags="class board")             # whiteboard 3.0 x 1.2 with traces of a lesson
    p.box("aluminium", -1.5, 0.88, 0, 1.5, 2.12, 0.025, "-z")
    p.quad("plastic_white", (-1.47, 0.91, 0.027), (1.47, 0.91, 0.027), (1.47, 2.09, 0.027), (-1.47, 2.09, 0.027))
    p.box("aluminium", -0.7, 0.85, 0.025, 0.7, 0.87, 0.1, "-z")
    for x, y, w, c in ((-1.3, 1.9, 0.7, "auto_drum"), (-1.3, 1.78, 0.5, "auto_drum"), (-1.3, 1.66, 0.6, "auto_drum"), (-1.2, 1.5, 0.45, "auto_red"), (0.95, 1.2, 0.35, "auto_moss"), (0.95, 1.1, 0.25, "auto_moss")):
        p.quad(c, (x, y, 0.029), (x + w, y + 0.006, 0.029), (x + w, y + 0.018, 0.029), (x, y + 0.012, 0.029))
    for a, b in (((-0.2, 1.2), (0.6, 1.2)), ((-0.2, 1.2), (-0.2, 1.9)), ((-0.2, 1.25), (0.1, 1.5)), ((0.1, 1.5), (0.35, 1.55)), ((0.35, 1.55), (0.58, 1.85))):
        p.rod("auto_drum", (*a, 0.029), (*b, 0.029), 0.006, 3)
    for k in range(3):
        p.box(("auto_red", "auto_drum", "auto_moss")[k], -0.5 + 0.16 * k, 0.87, 0.05, -0.38 + 0.16 * k, 0.885, 0.065, "-y")
    p = K.part("auto_board_small", "wall", tags="office board")
    p.box("aluminium", -0.75, 1.0, 0, 0.75, 2.0, 0.022, "-z")
    p.quad("plastic_white", (-0.73, 1.02, 0.024), (0.73, 1.02, 0.024), (0.73, 1.98, 0.024), (-0.73, 1.98, 0.024))
    for x, y, w, c in ((-0.6, 1.8, 0.5, "auto_drum"), (-0.6, 1.7, 0.35, "auto_drum"), (0.1, 1.5, 0.4, "auto_red")):
        p.quad(c, (x, y, 0.026), (x + w, y + 0.005, 0.026), (x + w, y + 0.016, 0.026), (x, y + 0.011, 0.026))
    p = K.part("auto_chalk", "wall", tags="class board")             # blackboard 4.0 x 1.25
    p.box("oak_dark", -2.05, 0.85, 0, 2.05, 2.15, 0.03, "-z")
    p.quad("#2E3B36", (-2.0, 0.9, 0.032), (2.0, 0.9, 0.032), (2.0, 2.1, 0.032), (-2.0, 2.1, 0.032))
    for x, y, w in ((-1.8, 1.9, 0.8), (-1.8, 1.77, 0.6), (-1.8, 1.64, 0.9), (0.9, 1.3, 0.7), (0.9, 1.17, 0.5)):
        p.quad("#C9CFC9", (x, y, 0.034), (x + w, y + 0.01, 0.034), (x + w, y + 0.022, 0.034), (x, y + 0.012, 0.034))
    p.box("oak_dark", -2.0, 0.82, 0.03, 2.0, 0.85, 0.1, "-z")
    p = K.part("auto_pins", "wall", tags="board notices")            # pin board 2.4 x 1.2 with sheets; no lettering
    p.box("auto_wood_tint", -1.2, 0.9, 0, 1.2, 2.1, 0.02, "-z")
    p.quad("cork", (-1.17, 0.93, 0.022), (1.17, 0.93, 0.022), (1.17, 2.07, 0.022), (-1.17, 2.07, 0.022))
    cols = ("paper", "auto_mist", "auto_sand", "paper", "auto_coral", "paper", "auto_teal", "paper", "auto_mustard")
    for k in range(13):
        x, y, w, h = -1.05 + (k % 7) * 0.3, 1.55 - (k // 7) * 0.52 + 0.04 * ((k * 3) % 4), 0.21, 0.3 - 0.06 * (k % 3)
        p.quad(cols[k % 9], (x, y, 0.024), (x + w, y + 0.01, 0.024), (x + w - 0.008, y + h, 0.024), (x - 0.008, y + h - 0.01, 0.024))
    p = K.part("auto_pinup", "wall", tags="studio board")            # work on show: large sheets on grey felt, 3.6 x 2.1
    p.box("auto_felt", -1.8, 0.45, 0, 1.8, 2.55, 0.025, "-z")
    for k, (x, y, w, h, c) in enumerate(((-1.65, 1.5, 0.6, 0.85, "paper"), (-0.95, 1.5, 0.6, 0.85, "auto_canvas"), (-0.25, 1.5, 0.6, 0.85, "paper"), (0.45, 1.5, 0.6, 0.85, "auto_mist"), (1.12, 1.5, 0.55, 0.85, "paper"),
                                         (-1.65, 0.6, 1.25, 0.8, "paper"), (-0.3, 0.6, 0.9, 0.8, "auto_sand"), (0.75, 0.6, 0.9, 0.8, "paper"))):
        p.quad(c, (x, y, 0.028), (x + w, y, 0.028), (x + w, y + h, 0.028), (x, y + h, 0.028))
        m = ("auto_petal_tint", "auto_navy", "auto_mustard", "auto_teal")[k % 4]
        if k % 3 == 0:
            p.quad(m, (x + 0.08, y + 0.1, 0.03), (x + w - 0.1, y + 0.1, 0.03), (x + w - 0.1, y + h * 0.55, 0.03), (x + 0.08, y + h * 0.55, 0.03))
        elif k % 3 == 1:
            p.tri(m, (x + 0.08, y + 0.12, 0.03), (x + w - 0.08, y + 0.12, 0.03), (x + w * 0.6, y + h - 0.15, 0.03))
        else:
            for j in range(3):
                p.quad(m, (x + 0.08 + j * 0.15, y + 0.12, 0.03), (x + 0.18 + j * 0.15, y + 0.12, 0.03), (x + 0.18 + j * 0.15, y + 0.3 + 0.12 * ((j * 2 + k) % 3), 0.03), (x + 0.08 + j * 0.15, y + 0.3 + 0.12 * ((j * 2 + k) % 3), 0.03))
    p = K.part("auto_tv", "wall", tags="screen")                     # 1.45 wide
    p.box("plastic_black", -0.73, 1.2, 0.03, 0.73, 2.04, 0.08, "-z")
    p.quad("screen", (-0.71, 1.22, 0.081), (0.71, 1.22, 0.081), (0.71, 2.02, 0.081), (-0.71, 2.02, 0.081))
    p.box("auto_screen_lit", -0.6, 1.35, 0.081, 0.1, 1.85, 0.083, "-z")
    p.box("plastic_white", 0.2, 1.7, 0.081, 0.6, 1.74, 0.083, "-z")
    p.box("plastic_white", 0.2, 1.6, 0.081, 0.5, 1.64, 0.083, "-z")
    p.box("steel_dark", -0.2, 1.5, 0, 0.2, 1.75, 0.03, "-z+z")
    p = K.part("auto_projection", "wall", tags="class screen")       # 3.2 x 1.9, down, dark
    p.box("plastic_white", -1.7, 2.78, 0, 1.7, 2.9, 0.12, "-z")
    p.quad("auto_white_matt", (-1.6, 0.98, 0.06), (1.6, 0.98, 0.06), (1.6, 2.78, 0.06), (-1.6, 2.78, 0.06))
    p.box("plastic_black", -1.62, 0.95, 0.045, 1.62, 0.98, 0.075, "-z")
    p = K.part("auto_clock", "wall", tags="clock")
    with p.at(0, 2.2, 0, rx=90):
        p.cyl("plastic_black", 0, 0, 0, 0.035, 0.17, n=12)
        p.cyl("plastic_white", 0, 0, 0.035, 0.037, 0.155, n=12)
    p.box("plastic_black", -0.006, 2.2, 0.038, 0.006, 2.31, 0.041, "-z")
    p.box("plastic_black", 0, 2.194, 0.038, 0.08, 2.206, 0.041, "-z")
    p = K.part("auto_exting", "wall", tags="fitting")
    p.cyl("auto_red", 0, 0.1, 0.55, 0.95, 0.07, n=7)
    p.cyl("plastic_black", 0, 0.1, 0.95, 1.04, 0.03, n=5)
    p.box("plastic_black", -0.02, 0.85, 0, 0.02, 0.9, 0.05, "-z")
    p.box("auto_red", -0.12, 1.45, 0, 0.12, 1.7, 0.01, "-z")
    p.box("plastic_white", -0.05, 1.5, 0.01, 0.05, 1.64, 0.012, "-z")
    p = K.part("auto_hose", "wall", tags="fitting")                  # hose cabinet
    p.box("auto_red", -0.35, 0.8, 0, 0.35, 1.5, 0.2, "-z")
    p.quad("auto_pane", (-0.28, 0.87, 0.202), (0.28, 0.87, 0.202), (0.28, 1.43, 0.202), (-0.28, 1.43, 0.202))
    p = K.part("auto_rad", "wall", tags="heating")                   # old column radiator under a wide window, 1.6 x 0.65
    for k in range(9):
        x = -0.72 + 0.18 * k
        p.box("auto_paint_tint", x - 0.06, 0.08, 0.05, x + 0.06, 0.66, 0.2, "-z")
    p.box("auto_paint_tint", -0.8, 0.14, 0.09, 0.8, 0.19, 0.15, "-y")
    p.rod("auto_paint_tint", (0.82, 0, 0.12), (0.82, 0.2, 0.12), 0.018, 4)
    p.far.box("auto_paint_tint", -0.78, 0.08, 0.05, 0.78, 0.66, 0.2, "-z")
    p.solid(-0.8, 0, 0.8, 0.22, 0.66)
    p = K.part("auto_convect", "wall", tags="heating")               # flat casing, 1.6
    p.box("auto_paint_tint", -0.8, 0.1, 0, 0.8, 0.6, 0.14, "-z")
    for y in (0.14, 0.17, 0.52, 0.55):
        p.box("steel_dark", -0.74, y, 0.14, 0.74, y + 0.012, 0.142, "-z")
    p.solid(-0.8, 0, 0.8, 0.15, 0.6)
    p = K.part("auto_shelf", "wall", tags="shelf")                   # one shelf with things, at 1.5
    p.box("auto_wood_tint", -0.6, 1.5, 0, 0.6, 1.53, 0.26, "-z")
    p.box("books", -0.55, 1.53, 0.04, -0.1, 1.76, 0.2, "-z-y")
    p.cyl("auto_petal_tint", 0.1, 0.12, 1.53, 1.68, 0.06, n=6)
    p.box("auto_card", 0.25, 1.53, 0.05, 0.52, 1.7, 0.22, "-z-y")
    p = K.part("auto_print", "wall", tags="picture")                 # a framed print 0.8 x 1.1
    p.box("trim_black", -0.42, 1.05, 0, 0.42, 2.15, 0.03, "-z")
    p.quad("paper", (-0.39, 1.08, 0.031), (0.39, 1.08, 0.031), (0.39, 2.12, 0.031), (-0.39, 2.12, 0.031))
    p.quad("auto_petal_tint", (-0.28, 1.25, 0.033), (0.28, 1.25, 0.033), (0.28, 1.65, 0.033), (-0.28, 1.65, 0.033))
    p.tri("fabric_tint2", (-0.28, 1.7, 0.033), (0.28, 1.7, 0.033), (0.05, 2.0, 0.033))
    p = K.part("auto_photo_row", "wall", tags="picture")             # four small frames in a row, 2.4 wide
    for k in range(4):
        x = -0.9 + 0.6 * k
        p.box("trim_black", x - 0.22, 1.35, 0, x + 0.22, 1.9, 0.025, "-z")
        p.quad("paper", (x - 0.2, 1.37, 0.026), (x + 0.2, 1.37, 0.026), (x + 0.2, 1.88, 0.026), (x - 0.2, 1.88, 0.026))
        a, b = (("#6B7884", "#39424B"), ("#8A7B66", "#4B3F33"), ("#7E8C76", "#36402F"), ("#9AA3A8", "#50585E"))[k]
        p.quad(a, (x - 0.14, 1.55, 0.028), (x + 0.14, 1.55, 0.028), (x + 0.14, 1.8, 0.028), (x - 0.14, 1.8, 0.028))
        p.quad(b, (x - 0.14, 1.46, 0.028), (x + 0.14, 1.46, 0.028), (x + 0.14, 1.55 + 0.03 * k, 0.028), (x - 0.14, 1.6, 0.028))
    p = K.part("auto_roller_door", "wall", tags="garage door")       # inside of a roller door, shut: 3.0 wide, 3.1 high
    for x in (-1.58, 1.5):
        p.box("steel_dark", x, 0, 0, x + 0.08, 3.1, 0.12, "-z")
    p.box("steel", -1.6, 3.05, 0, 1.6, 3.45, 0.4, "-z")
    for k in range(10):
        p.quad("aluminium", (-1.5, 0.31 * k, 0.04), (1.5, 0.31 * k, 0.04), (1.5, 0.31 * k + 0.31, 0.06), (-1.5, 0.31 * k + 0.31, 0.06), (0.86, 0.86, 1, 1))
    p.box("auto_yellow", -1.5, 0, 0.04, 1.5, 0.09, 0.09, "-z")
    p.box("plastic_grey", 1.72, 1.1, 0, 1.86, 1.4, 0.08, "-z")
    p.box("exit_red", 1.76, 1.15, 0.08, 1.82, 1.21, 0.09, "-z")
    p.box("exit_green", 1.76, 1.27, 0.08, 1.82, 1.33, 0.09, "-z")
    p = K.part("auto_unit_door", "wall", tags="store door")          # shutter of a small storage unit, 1.2 x 2.1
    p.box("steel_dark", -0.66, 0, 0, -0.6, 2.2, 0.04, "-z")
    p.box("steel_dark", 0.6, 0, 0, 0.66, 2.2, 0.04, "-z")
    p.box("steel_dark", -0.6, 2.1, 0, 0.6, 2.2, 0.04, "-z-x+x")
    for k in range(7):
        p.quad("auto_paint_tint", (-0.6, 0.3 * k, 0.012), (0.6, 0.3 * k, 0.012), (0.6, 0.3 * k + 0.3, 0.03), (-0.6, 0.3 * k + 0.3, 0.03), (0.84, 0.84, 1, 1))
    p.box("steel", 0.4, 0.95, 0.03, 0.52, 1.0, 0.06, "-z")
    p = K.part("auto_drape", "wall", tags="stage cloth")             # black drapes 3.0 wide, 3.4 high
    n = 12
    for k in range(n):
        x0, x1 = -1.5 + 3 * k / n, -1.5 + 3 * (k + 1) / n
        a, b = (0.05, 0.16) if k % 2 else (0.16, 0.05)
        p.quad("auto_drape", (x0, 0.03, a), (x1, 0.03, b), (x1, 3.4, b), (x0, 3.4, a), (0.8, 1, 1, 0.8) if k % 2 else (1, 0.8, 0.8, 1))
    p.rod("steel_dark", (-1.5, 3.42, 0.1), (1.5, 3.42, 0.1), 0.02, 4, True)
    p = K.part("auto_mirror", "wall", tags="studio mirror")          # dance mirror 2.4 x 2.1
    p.box("aluminium", -1.2, 0.2, 0, 1.2, 2.32, 0.02, "-z")
    p.quad("mirror", (-1.18, 0.22, 0.021), (-0.01, 0.22, 0.021), (-0.01, 2.3, 0.021), (-1.18, 2.3, 0.021))
    p.quad("mirror", (0.01, 0.22, 0.021), (1.18, 0.22, 0.021), (1.18, 2.3, 0.021), (0.01, 2.3, 0.021))
    p = K.part("auto_baffle", "wall", tags="sound")                  # sound panels 2.4 x 1.8
    for k in range(3):
        p.box(("fabric_tint", "auto_foam", "fabric_tint")[k], -1.2 + 0.81 * k, 0.6, 0, -1.2 + 0.81 * k + 0.78, 2.4, 0.06, "-z")
    p = K.part("auto_cabinet_wire", "wall", tags="fitting")          # electric boxes and conduit up to the ceiling side
    p.box("plastic_grey", -0.3, 1.0, 0, 0.1, 1.7, 0.16, "-z")
    p.box("plastic_grey", 0.2, 1.2, 0, 0.42, 1.55, 0.12, "-z")
    p.box("steel_dark", -0.26, 1.05, 0.16, 0.06, 1.65, 0.163, "-z")
    p.box("auto_yellow", -0.16, 1.5, 0.163, -0.04, 1.6, 0.165, "-z")
    for x in (-0.2, -0.05, 0.3):
        p.box("steel", x - 0.015, 1.55 if x > 0 else 1.7, 0.03, x + 0.015, 2.9, 0.06, "-z")


    p = K.part("auto_slat_wall", "wall", tags="panel")               # wooden slats behind a desk, 3.2 x 2.6
    p.box("auto_wood_tint", -1.6, 0.0, 0, 1.6, 2.6, 0.012, "-z")
    for k in range(16):
        x = -1.55 + k * 0.2045
        p.box("auto_wood_tint", x - 0.035, 0.02, 0.012, x + 0.035, 2.58, 0.05, "-z-y")


# ---- lamps -----------------------------------------------------------------------------------------

def lamps(K):
    p = K.part("auto_strip", "ceiling", tags="lamp")                 # bare LED batten 2.4 m on two wires
    for x in (-0.9, 0.9):
        p.box("steel_dark", x - 0.004, -0.5, -0.004, x + 0.004, 0, 0.004, "-y+y")
    p.box("plastic_white", -1.2, -0.56, -0.05, 1.2, -0.5, 0.05)
    p.box("auto_led", -1.18, -0.585, -0.035, 1.18, -0.56, 0.035, "+y")
    p.light(0, -0.62, 0, 1.6)
    p = K.part("auto_line", "ceiling", tags="lamp")                  # slim black line of light 3 m
    for x in (-1.2, 1.2):
        p.box("plastic_black", x - 0.003, -0.6, -0.003, x + 0.003, 0, 0.003, "-y+y")
    p.box("plastic_black", -1.5, -0.68, -0.03, 1.5, -0.6, 0.03)
    p.box("auto_led_warm", -1.49, -0.685, -0.025, 1.49, -0.68, 0.025, "+y")
    p.light(0, -0.75, 0, 1.7)
    p = K.part("auto_bay", "ceiling", tags="lamp")                   # round lamp of a workshop hall
    p.box("steel_dark", -0.006, -0.5, -0.006, 0.006, 0, 0.006, "-y+y")
    p.cyl("steel_dark", 0, 0, -0.66, -0.5, 0.1, 0.05, n=8)
    p.cyl("auto_paint_tint", 0, 0, -0.84, -0.66, 0.24, 0.1, n=10, caps=False)
    p.cyl("auto_led", 0, 0, -0.835, -0.83, 0.22, n=10)
    p.light(0, -0.9, 0, 2.4)
    p = K.part("auto_dome", "ceiling", tags="lamp")                  # enamel shade
    p.box("plastic_black", -0.004, -0.75, -0.004, 0.004, 0, 0.004, "-y+y")
    p.lathe("auto_paint_tint", 0, 0, [(0.21, -1.0), (0.17, -0.88), (0.05, -0.8), (0.03, -0.74)], 10)
    p.lathe("auto_white_matt", 0, 0, [(0.05, -0.8), (0.165, -0.885), (0.205, -0.995)], 10)
    p.cyl("lamp_warm", 0, 0, -0.96, -0.86, 0.05, n=6)
    p.light(0, -1.05, 0, 1.2)
    p = K.part("auto_globe", "ceiling", tags="lamp")                 # milk glass ball on a rod, as old showrooms had
    p.box("brass", -0.008, -0.8, -0.008, 0.008, 0, 0.008, "-y+y")
    p.lathe("lamp_warm", 0, 0, [(0, -1.22), (0.15, -1.16), (0.21, -1.01), (0.15, -0.86), (0.05, -0.8)], 10)
    p.light(0, -1.3, 0, 1.6)
    p = K.part("auto_track", "ceiling", tags="lamp")                 # track 2.0 with three spots
    p.box("plastic_black", -1.0, -0.04, -0.02, 1.0, 0, 0.02, "+y")
    for k in range(3):
        with p.at(-0.7 + 0.7 * k, -0.12, 0.04, rx=35, rz=(k - 1) * 12):
            p.cyl("plastic_black", 0, 0, -0.16, 0.02, 0.05, n=6)
            c = [(0.042 * math.cos(math.pi * i / 3), -0.162, -0.042 * math.sin(math.pi * i / 3)) for i in range(6)][::-1]
            p.quad("lamp_warm", c[0], c[1], c[2], c[3])
            p.quad("lamp_warm", c[3], c[4], c[5], c[0])
    p.light(-0.35, -0.35, 0.1, 0.8)
    p.light(0.35, -0.35, 0.1, 0.8)
    p = K.part("auto_ring", "ceiling", tags="lamp")                  # thin ring of light 1.4 m
    n = 14
    for k in range(3):
        a = 2 * math.pi * k / 3
        p.rod("steel_dark", (0.0, 0, 0.0), (0.68 * math.cos(a), -0.9, 0.68 * math.sin(a)), 0.004, 3)
    for k in range(n):
        a, b = 2 * math.pi * k / n, 2 * math.pi * (k + 1) / n
        P = lambda r, t, y: (r * math.cos(t), y, r * math.sin(t))
        p.quad("plastic_black", P(0.72, b, -0.96), P(0.72, a, -0.96), P(0.72, a, -0.9), P(0.72, b, -0.9))
        p.quad("plastic_black", P(0.65, a, -0.96), P(0.65, b, -0.96), P(0.65, b, -0.9), P(0.65, a, -0.9))
        p.quad("auto_led_warm", P(0.65, a, -0.96), P(0.72, a, -0.96), P(0.72, b, -0.96), P(0.65, b, -0.96))
        p.quad("plastic_black", P(0.65, b, -0.9), P(0.72, b, -0.9), P(0.72, a, -0.9), P(0.65, a, -0.9))
    p.light(0, -1.05, 0, 2.0)
    p = K.part("auto_down", "ceiling", tags="lamp")
    p.cyl("trim_white", 0, 0, -0.02, 0, 0.11, n=8)
    p.cyl("auto_led_warm", 0, 0, -0.024, -0.02, 0.085, n=8)
    p.light(0, -0.12, 0, 0.7)
    p = K.part("auto_vent", "ceiling", tags="air")                   # flat outlet in a tiled ceiling
    p.box("plastic_white", -0.3, -0.012, -0.3, 0.3, 0, 0.3, "+y")
    for k in range(3):
        r = 0.24 - 0.08 * k
        p.box("plastic_grey", -r, -0.018 - 0.002 * k, -r, r, -0.012, r, "+y")
        p.box("plastic_white", -r + 0.03, -0.022 - 0.002 * k, -r + 0.03, r - 0.03, -0.018, r - 0.03, "+y")
    p = K.part("auto_fan", "ceiling", tags="air")                    # large slow fan
    p.box("steel_dark", -0.015, -0.7, -0.015, 0.015, 0, 0.015, "-y+y")
    p.cyl("steel_dark", 0, 0, -0.85, -0.68, 0.12, n=8)
    for k in range(5):
        with p.at(0, -0.8, 0, ry=72 * k):
            p.box("aluminium", 0.1, -0.01, -0.09, 1.5, 0.01, 0.09)


# ---- washrooms -------------------------------------------------------------------------------------

def bowl(p, x, z, h=0.42):
    p.prism("porcelain", [(x - 0.17, z), (x + 0.17, z), (x + 0.19, z + 0.3), (x + 0.1, z + 0.52), (x - 0.1, z + 0.52), (x - 0.19, z + 0.3)][::-1], 0.12, h)
    p.box("porcelain", x - 0.1, 0, z + 0.05, x + 0.1, 0.12, z + 0.35, "+y")


def wet(K):
    p = K.part("auto_stall", "wall", tags="wash")                    # one stall 0.95 x 1.5: its left wall, door ajar, bowl; put them side by side
    bowl(p, 0.0, 0.02)
    p.box("porcelain", -0.18, 0.42, 0.02, 0.18, 0.46, 0.5, "-y")
    p.box("chrome", -0.04, 0.6, 0, 0.04, 0.72, 0.08, "-z")
    p.box("fabric_tint", -0.485, 0.15, 0, -0.465, 2.05, 1.5, "-z")
    p.box("fabric_tint", -0.485, 0.15, 1.48, -0.33, 2.05, 1.5)
    p.box("fabric_tint", 0.31, 0.15, 1.48, 0.465, 2.05, 1.5)
    with p.at(-0.32, 0, 1.49, ry=-62):
        p.box("fabric_tint", 0, 0.15, -0.012, 0.6, 2.05, 0.012)
    p.box("plastic_white", -0.465, 0.65, 0.55, -0.34, 0.85, 0.75, "-x")
    p.solid(-0.485, 0, -0.465, 1.5, 2.05)
    p.solid(-0.2, 0, 0.2, 0.55, 0.8)
    p.far.box("fabric_tint", -0.485, 0.15, 0, -0.465, 2.05, 1.5, "-z")
    p.far.box("fabric_tint", -0.485, 0.15, 1.48, -0.33, 2.05, 1.5)
    p.far.box("fabric_tint", 0.31, 0.15, 1.48, 0.465, 2.05, 1.5)
    p.far.box("porcelain", -0.18, 0.1, 0, 0.18, 0.44, 0.52, "-z")
    p = K.part("auto_stall_wall", "wall", tags="wash")               # the last wall of a row
    p.box("fabric_tint", -0.01, 0.15, 0, 0.01, 2.05, 1.5, "-z")
    p.solid(-0.01, 0, 0.01, 1.5, 2.05)
    p = K.part("auto_wc", "wall", tags="wash")                       # bowl with its cistern and a paper roll
    bowl(p, 0.0, 0.02)
    p.box("porcelain", -0.18, 0.42, 0.02, 0.18, 0.46, 0.5, "-y")
    p.box("porcelain", -0.19, 0.46, 0, 0.19, 0.82, 0.17, "-z")
    p.box("plastic_white", 0.36, 0.62, 0, 0.48, 0.74, 0.1, "-z")
    p.solid(-0.2, 0, 0.2, 0.55, 0.82)
    p = K.part("auto_basin", "wall", tags="wash")                    # one basin with a mirror
    p.prism("porcelain", [(-0.28, 0.0), (0.28, 0.0), (0.26, 0.4), (-0.26, 0.4)][::-1], 0.74, 0.86)
    p.box("chrome", -0.015, 0.86, 0.05, 0.015, 0.98, 0.08, "-y")
    p.box("chrome", -0.012, 0.96, 0.08, 0.012, 0.98, 0.2)
    p.box("steel", -0.02, 0.45, 0.12, 0.02, 0.74, 0.16, "+y")
    p.quad("mirror", (-0.27, 1.1, 0.012), (0.27, 1.1, 0.012), (0.27, 1.85, 0.012), (-0.27, 1.85, 0.012))
    p.box("auto_led", -0.25, 1.88, 0, 0.25, 1.92, 0.05, "-z")
    p.solid(-0.28, 0, 0.28, 0.4, 0.88)
    p = K.part("auto_basins", "wall", tags="wash")                   # counter with three basins and a mirror, 2.1 wide
    p.box("auto_paint_tint", -1.05, 0.78, 0, 1.05, 0.86, 0.55, "-z")
    for x in (-0.7, 0, 0.7):
        p.quad("porcelain", (x - 0.22, 0.862, 0.46), (x + 0.22, 0.862, 0.46), (x + 0.22, 0.862, 0.14), (x - 0.22, 0.862, 0.14), (0.75, 0.75, 0.95, 0.95))
        p.box("chrome", x - 0.015, 0.86, 0.06, x + 0.015, 1.0, 0.09, "-y")
        p.box("chrome", x - 0.012, 0.98, 0.09, x + 0.012, 1.0, 0.22)
        p.box("steel", x - 0.02, 0.45, 0.2, x + 0.02, 0.78, 0.24, "+y")
    p.quad("mirror", (-1.03, 1.12, 0.012), (1.03, 1.12, 0.012), (1.03, 1.95, 0.012), (-1.03, 1.95, 0.012))
    p.box("auto_led", -1.0, 1.98, 0, 1.0, 2.03, 0.06, "-z")
    p.box("plastic_white", 0.3, 0.86, 0.02, 0.4, 1.0, 0.1, "-y")
    p.light(0, 1.95, 0.3, 0.5)
    p.solid(-1.05, 0, 1.05, 0.55, 0.88)
    p = K.part("auto_urinals", "wall", tags="wash")                  # three with screens, 2.1 wide
    for x in (-0.7, 0, 0.7):
        p.prism("porcelain", [(x - 0.17, 0.0), (x + 0.17, 0.0), (x + 0.15, 0.26), (x - 0.15, 0.26)][::-1], 0.55, 0.72)
        p.box("porcelain", x - 0.17, 0.72, 0, x + 0.17, 1.12, 0.1, "-z")
        p.box("chrome", x - 0.015, 1.12, 0.02, x + 0.015, 1.3, 0.05, "-z")
    for x in (-0.35, 0.35):
        p.box("fabric_tint", x - 0.01, 0.5, 0, x + 0.01, 1.35, 0.42, "-z")
    p.solid(-0.95, 0, 0.95, 0.42, 1.3)
    p = K.part("auto_towels", "wall", tags="wash")
    p.box("stainless", -0.15, 1.1, 0, 0.15, 1.5, 0.12, "-z")
    p.box("paper", -0.1, 1.0, 0.04, 0.1, 1.1, 0.05, "-z+y")
    p.box("stainless", -0.17, 0.1, 0, 0.17, 0.75, 0.24, "-z")
    p.solid(-0.17, 0, 0.17, 0.24, 0.75)
    p = K.part("auto_shower", "wall", tags="wash")                   # 0.95 wide, side wall, curtain
    p.box("tile_white", -0.48, 0, 0, -0.44, 2.1, 0.95, "-z")
    p.quad("tile_grey", (-0.44, 0.03, 0.95), (0.48, 0.03, 0.95), (0.48, 0.03, 0), (-0.44, 0.03, 0))
    p.rod("chrome", (0, 1.0, 0.05), (0, 2.05, 0.05), 0.012, 4)
    p.cyl("chrome", 0, 0.16, 1.98, 2.02, 0.08, n=7)
    p.box("chrome", -0.05, 1.0, 0, 0.05, 1.12, 0.06, "-z")
    p.rod("steel", (-0.44, 2.0, 0.93), (0.48, 2.0, 0.93), 0.01, 4)
    for k in range(4):
        p.quad("fabric_tint", (-0.42 + 0.08 * k, 0.15, 0.93 + 0.03 * (k % 2)), (-0.34 + 0.08 * k, 0.15, 0.96 - 0.03 * (k % 2)), (-0.34 + 0.08 * k, 1.99, 0.96 - 0.03 * (k % 2)), (-0.42 + 0.08 * k, 1.99, 0.93 + 0.03 * (k % 2)))
    p.solid(-0.48, 0, -0.44, 0.95, 2.1)


# ---- things here and there -------------------------------------------------------------------------

def things(K):
    p = K.part("auto_plant", tags="plant")                           # broad leaves in a tub, 1.5 high
    p.cyl("auto_petal_tint", 0, 0, 0, 0.4, 0.17, 0.22, n=8)
    p.cyl("soil", 0, 0, 0.36, 0.38, 0.2, n=8)
    for k in range(9):
        a = 2.4 * k
        r, h = 0.16 + 0.05 * (k % 4), 0.75 + 0.09 * k
        c, s = math.cos(a), math.sin(a)
        A, B, C = (0.02 * c, 0.4, 0.02 * s), (r * c * 1.2, h * 0.8, r * s * 1.2), (r * c * 2.0, h, r * s * 2.0)
        w = 0.085
        m = ("auto_leaf", "auto_leaf_dark", "plant_green")[k % 3]
        p.sheet(m, (A[0] + s * 0.01, A[1], A[2] - c * 0.01), (B[0] + s * w, B[1], B[2] - c * w), (C[0], C[1], C[2]), (B[0] - s * w, B[1] + 0.03, B[2] + c * w))
    p.solid(-0.22, -0.22, 0.22, 0.22, 0.9)
    p = K.part("auto_tree", tags="plant")                            # small tree in a square tub, 2.4 high
    p.box("auto_petal_tint", -0.28, 0, -0.28, 0.28, 0.5, 0.28)
    p.rod("oak_dark", (0, 0.5, 0), (0.03, 1.5, 0.02), 0.025, 5)
    for x, y, z, r, m in ((0, 1.75, 0, 0.42, "auto_leaf_dark"), (0.18, 2.05, 0.1, 0.32, "auto_leaf"), (-0.2, 1.98, -0.1, 0.3, "plant_green")):
        p.lathe(m, x, z, [(0, y - r * 0.8), (r * 0.8, y - r * 0.35), (r, y + r * 0.1), (r * 0.6, y + r * 0.6), (0, y + r * 0.8)], 7)
    p.solid(-0.28, -0.28, 0.28, 0.28, 1.4)
    p = K.part("auto_bin", tags="bin")
    p.cyl("auto_paint_tint", 0, 0, 0, 0.5, 0.15, 0.18, n=8)
    p.solid(-0.17, -0.17, 0.17, 0.17, 0.5)
    p = K.part("auto_bins", tags="bin")                              # three kinds of waste, 1.2 wide
    for k, c in enumerate(("auto_drum", "auto_moss", "plastic_black")):
        x = -0.4 + 0.4 * k
        p.box("laminate_grey", x - 0.19, 0, -0.22, x + 0.19, 0.95, 0.22)
        p.box(c, x - 0.15, 0.72, 0.22, x + 0.15, 0.86, 0.225, "-z")
        p.box("plastic_black", x - 0.1, 0.76, 0.225, x + 0.1, 0.82, 0.228, "-z")
    p.solid(-0.6, -0.22, 0.6, 0.23, 0.95)
    p = K.part("auto_boxes", tags="clutter store")                   # a few cartons on one another
    p.box("auto_card", -0.35, 0, -0.25, 0.2, 0.38, 0.22)
    p.box("auto_card_dark", -0.28, 0.38, -0.2, 0.12, 0.66, 0.16)
    with p.at(0.42, 0, 0.05, ry=18):
        p.box("auto_card", -0.18, 0, -0.18, 0.2, 0.3, 0.18)
    p.box("auto_canvas", -0.1, 0.381, -0.26, -0.04, 0.383, 0.23)
    p.solid(-0.35, -0.28, 0.65, 0.28, 0.6)
    p = K.part("auto_shelf_pots", "wall", tags="shop plants")        # 1.2 wide, 1.9 high: small plants, empty pots, cans
    for x in (-0.6, 0.57):
        p.box("auto_wood_tint", x, 0, 0, x + 0.03, 1.9, 0.38, "-z")
    for k, y in enumerate((0.16, 0.62, 1.08, 1.54)):
        p.box("auto_wood_tint", -0.57, y - 0.025, 0, 0.57, y, 0.38, "-z")
        for i in range(4):
            x, m = -0.42 + 0.28 * i, (i + k * 2) % 5
            pot = ("auto_orange", "auto_soap", "plastic_white", "auto_card", "plastic_grey")[m]
            p.cyl(pot, x, 0.2, y, y + 0.14, 0.065, 0.085, n=6)
            if m != 3:
                h = (0.2, 0.26, 0.16, 0, 0.23)[m]
                for q in range(3):
                    a = q * 2.1 + i
                    c_, s_ = math.cos(a), math.sin(a)
                    p.sheet(("auto_leaf", "auto_leaf_dark", "plant_green")[(i + k) % 3], (x, y + 0.13, 0.2), (x + 0.07 * c_ - 0.035 * s_, y + 0.13 + h * 0.6, 0.2 + 0.07 * s_ + 0.035 * c_), (x + 0.15 * c_, y + 0.13 + h, 0.2 + 0.13 * s_), (x + 0.07 * c_ + 0.035 * s_, y + 0.13 + h * 0.6, 0.2 + 0.07 * s_ - 0.035 * c_))
                p.lathe("auto_leaf", x, 0.2, [(0.02, y + 0.14), (0.085, y + 0.14 + h * 0.4), (0.03, y + 0.14 + h * 0.75)], 5)
    p.solid(-0.6, 0, 0.6, 0.38, 1.9)
    p = K.part("auto_ladder", tags="clutter")
    for s in (-1, 1):
        for x in (-0.24, 0.24):
            p.rod("aluminium", (x, 0, s * 0.45), (x * 0.75, 1.75, s * 0.04), 0.018, 4)
    for k in range(5):
        y = 0.3 + 0.3 * k
        p.box("aluminium", -0.22, y - 0.015, 0.45 - 0.07 * k - 0.1, 0.22, y + 0.015, 0.45 - 0.07 * k)
    p.box("auto_orange", -0.2, 1.74, -0.12, 0.2, 1.78, 0.12)
    p.solid(-0.26, -0.47, 0.26, 0.47, 1.6)
    p = K.part("auto_trolley", tags="workshop")                      # flat cart with a bow
    p.box("auto_wood_tint", -0.6, 0.2, -0.35, 0.6, 0.25, 0.35)
    for x in (-0.48, 0.48):
        for z in (-0.27, 0.27):
            p.cyl("auto_tyre", x, z, 0, 0.18, 0.05, n=6)
    p.rod("steel", (-0.62, 0.22, -0.3), (-0.66, 0.95, -0.3), 0.016, 4)
    p.rod("steel", (-0.62, 0.22, 0.3), (-0.66, 0.95, 0.3), 0.016, 4)
    p.rod("steel", (-0.66, 0.95, -0.3), (-0.66, 0.95, 0.3), 0.016, 4)
    p.box("auto_card", -0.35, 0.25, -0.25, 0.1, 0.6, 0.2)
    p.solid(-0.68, -0.35, 0.6, 0.35, 0.95)
    p = K.part("auto_vending", "wall", tags="food machine")          # 1.0 x 0.8 x 1.85
    p.box("auto_paint_tint", -0.5, 0.05, 0, 0.5, 1.85, 0.78, "-z")
    p.quad("auto_pane", (-0.44, 0.55, 0.782), (0.2, 0.55, 0.782), (0.2, 1.75, 0.782), (-0.44, 1.75, 0.782))
    for r in range(5):
        for k in range(5):
            p.box(SPINES[(r * 2 + k) % 7], -0.42 + k * 0.122, 0.6 + r * 0.23, 0.783, -0.33 + k * 0.122, 0.75 + r * 0.23, 0.79, "-z")
    p.box("auto_screen_lit", 0.27, 1.3, 0.782, 0.44, 1.5, 0.79, "-z")
    p.box("plastic_black", -0.4, 0.18, 0.782, 0.15, 0.4, 0.79, "-z")
    p.light(0, 1.2, 1.0, 0.25)
    p.solid(-0.5, 0, 0.5, 0.8, 1.85)
    p = K.part("auto_cooler", tags="office water")
    p.box("plastic_white", -0.16, 0, -0.16, 0.16, 0.95, 0.16)
    p.cyl("auto_soap", 0, 0, 0.98, 1.3, 0.13, n=9)
    p.cyl("auto_soap", 0, 0, 0.93, 0.98, 0.05, n=6)
    p.box("plastic_grey", -0.1, 0.62, 0.16, 0.1, 0.66, 0.22, "-z")
    p.solid(-0.17, -0.17, 0.17, 0.2, 1.3)
    p = K.part("auto_copier", tags="office machine")
    p.box("laminate_white", -0.32, 0.05, -0.32, 0.32, 0.85, 0.32)
    p.box("plastic_grey", -0.32, 0.85, -0.32, 0.32, 1.1, 0.28)
    p.box("plastic_black", -0.26, 0.9, 0.28, 0.2, 0.95, 0.285, "-z")
    p.box("screen", 0.05, 1.1, 0.12, 0.28, 1.115, 0.28)
    for y in (0.2, 0.42, 0.64):
        p.box("steel_dark", -0.28, y, 0.32, 0.28, y + 0.008, 0.322, "-z")
    p.box("plastic_grey", -0.62, 0.62, -0.25, -0.32, 0.66, 0.25)
    p.solid(-0.62, -0.32, 0.32, 0.33, 1.1)
    p = K.part("auto_mat", tags="floor mat")                         # exercise mat 1.0 x 2.0
    p.box("fabric_tint", -0.5, 0, -1.0, 0.5, 0.025, 1.0)
    with p.at(0.3, 0.025, -0.82, ry=12):                             # a block and a folded towel on it
        p.box("auto_foam", -0.12, 0, -0.08, 0.12, 0.1, 0.08)
    p.box("plastic_white", -0.36, 0.025, 0.62, -0.06, 0.06, 0.86)
    p = K.part("auto_barre", tags="studio dance")                    # barre on two feet, 2.4 long
    for x in (-1.05, 1.05):
        p.box("steel_dark", x - 0.03, 0, -0.3, x + 0.03, 0.04, 0.3)
        p.rod("steel", (x, 0.02, 0), (x, 1.08, 0), 0.02, 5)
    for y in (0.82, 1.08):
        p.rod("oak_light", (-1.2, y, 0), (1.2, y, 0), 0.022, 6, True)
    p.solid(-1.2, -0.12, 1.2, 0.12, 1.1)
    p = K.part("auto_wall_bars", "wall", tags="gym")                 # climbing bars on a wall, 1.0 wide, 2.5 high
    for x in (-0.5, 0.44):
        p.box("auto_wood_tint", x, 0, 0, x + 0.06, 2.5, 0.14, "-z")
    for k in range(12):
        p.box("oak_light", -0.44, 0.16 + 0.2 * k, 0.06, 0.44, 0.195 + 0.2 * k, 0.1)
    p.solid(-0.5, 0, 0.5, 0.16, 2.5)
    p = K.part("auto_balls", "wall", tags="gym")                     # a rack with two rows of large balls, 1.8 wide
    for x in (-0.9, 0.86):
        p.box("steel_dark", x, 0, 0, x + 0.04, 1.75, 0.5, "-z")
    for y, m in ((0.14, 0), (0.95, 1)):
        for z in (0.1, 0.42):
            p.rod("steel_dark", (-0.88, y, z), (0.88, y, z), 0.015, 4)
        for k in range(3):
            prof = [(0.05, 0.02), (0.2, 0.09), (0.28, 0.28), (0.2, 0.47), (0.05, 0.54)]
            p.lathe(("fabric_tint", "auto_orange", "plastic_grey", "auto_soap")[(k + m) % 4], -0.57 + 0.57 * k, 0.27, [(a, b + y - 0.02) for a, b in prof], 8)
    p.solid(-0.9, 0, 0.9, 0.55, 1.75)
    p = K.part("auto_mat_rolls", "wall", tags="gym store")           # shelf with rolled mats, 1.4 wide
    for x in (-0.7, 0.67):
        p.box("auto_wood_tint", x, 0, 0, x + 0.03, 1.3, 0.62, "-z")
    for k in range(3):
        y = 0.06 + 0.42 * k
        p.box("auto_wood_tint", -0.67, y - 0.03, 0, 0.67, y, 0.62, "-z")
        for i in range(6):
            p.rod(("fabric_tint", "fabric_tint2", "auto_foam")[(i + k * 2) % 3], (-0.55 + 0.22 * i, y + 0.095, 0.04), (-0.55 + 0.22 * i, y + 0.095, 0.6 - 0.03 * ((i * 5 + k) % 3)), 0.09, 7, True)
    p.box("auto_wood_tint", -0.7, 1.3, 0, 0.7, 1.33, 0.62, "-z")
    p.solid(-0.7, 0, 0.7, 0.62, 1.33)
    p = K.part("auto_bag", "ceiling", tags="gym")                    # a heavy bag that hangs in a room of about 3.2 m
    p.rod("steel_dark", (0, 0, 0), (0, -0.75, 0), 0.012, 4)
    p.cyl("fabric_tint", 0, 0, -1.95, -0.75, 0.17, n=9)
    p.cyl("plastic_black", 0, 0, -1.2, -1.12, 0.174, n=9, caps=False)
    p = K.part("auto_rug", tags="floor rug")                         # rug under a group of seats, 3.4 x 2.6, a border in the second colour
    p.quad("fabric_tint", (-1.7, 0.008, 1.3), (1.7, 0.008, 1.3), (1.7, 0.008, -1.3), (-1.7, 0.008, -1.3))
    for z0, z1 in ((-1.12, -1.02), (1.02, 1.12), (-0.05, 0.05)):
        p.quad("fabric_tint2", (-1.7, 0.011, z1), (1.7, 0.011, z1), (1.7, 0.011, z0), (-1.7, 0.011, z0))
    p = K.part("auto_stands", tags="music")                          # music stand and a stool
    p.rod("plastic_black", (0, 0, 0), (0, 0.95, 0), 0.014, 4)
    for a in (0, 2.1, 4.2):
        p.rod("plastic_black", (0, 0.22, 0), (0.26 * math.cos(a), 0, 0.26 * math.sin(a)), 0.01, 3)
    with p.at(0, 1.05, 0.02, rx=-65):
        p.box("plastic_black", -0.24, 0, -0.17, 0.24, 0.012, 0.17)
        p.quad("paper", (-0.2, 0.014, 0.13), (0.2, 0.014, 0.13), (0.2, 0.014, -0.12), (-0.2, 0.014, -0.12))
    p = K.part("auto_piano", "wall", tags="music")                   # upright piano, light
    p.box("auto_wood_tint", -0.75, 0, 0, 0.75, 1.2, 0.35, "-z")
    p.box("auto_wood_tint", -0.75, 0.6, 0.35, 0.75, 0.68, 0.6, "-z")
    p.box("plastic_white", -0.66, 0.68, 0.38, 0.66, 0.7, 0.55, "-y")
    for k in range(14):
        p.box("plastic_black", -0.62 + k * 0.09, 0.7, 0.38, -0.58 + k * 0.09, 0.715, 0.48, "-y")
    for x in (-0.72, 0.68):
        p.box("auto_wood_tint", x, 0, 0.35, x + 0.05, 0.6, 0.58, "-z")
    p.box("paper", -0.2, 0.9, 0.35, 0.2, 1.15, 0.36, "-z")
    p.solid(-0.75, 0, 0.75, 0.6, 1.2)
    p = K.part("auto_drums", tags="music")                           # a small kit
    p.rod("auto_paint_tint", (0, 0.28, -0.2), (0, 0.28, 0.25), 0.27, 9, True)
    for x, z, r, y0, y1 in ((-0.42, 0.0, 0.19, 0.45, 0.62), (0.5, -0.05, 0.22, 0.25, 0.62), (-0.18, 0.1, 0.15, 0.66, 0.85), (0.18, 0.1, 0.16, 0.66, 0.85)):
        p.cyl("auto_paint_tint", x, z, y0, y1, r, n=8)
        p.cyl("plastic_white", x, z, y1, y1 + 0.004, r * 0.95, n=8)
    for x, z, y in ((-0.6, 0.3, 1.05), (0.6, 0.35, 1.2)):
        p.rod("chrome", (x, 0, z), (x, y, z), 0.01, 3)
        p.cyl("brass", x, z, y, y + 0.015, 0.21, 0.04, n=9)
    p.cyl("leather_black", 0, -0.62, 0.42, 0.5, 0.17, n=8)
    p.cyl("chrome", 0, -0.62, 0, 0.42, 0.03, n=5, caps=False)
    p.solid(-0.75, -0.8, 0.75, 0.45, 1.0)
    p = K.part("auto_easel", tags="studio")                          # easel with a canvas, seen from +z
    p.rod("auto_wood_tint", (-0.28, 0, 0.12), (-0.05, 1.8, -0.1), 0.018, 4)
    p.rod("auto_wood_tint", (0.28, 0, 0.12), (0.05, 1.8, -0.1), 0.018, 4)
    p.rod("auto_wood_tint", (0, 0, -0.45), (0, 1.6, -0.1), 0.016, 4)
    p.box("auto_wood_tint", -0.32, 0.72, 0.0, 0.32, 0.76, 0.12)
    with p.at(0, 0.76, 0.05, rx=-7):
        p.box("auto_canvas", -0.38, 0, -0.02, 0.38, 0.95, 0.01)
        p.quad("auto_petal_tint", (-0.32, 0.06, 0.012), (0.1, 0.06, 0.012), (0.18, 0.5, 0.012), (-0.32, 0.6, 0.012))
        p.quad("fabric_tint2", (0.12, 0.1, 0.012), (0.33, 0.1, 0.012), (0.33, 0.85, 0.012), (0.2, 0.85, 0.012))
    p.solid(-0.38, -0.45, 0.38, 0.16, 1.7)
    p.far.quad("auto_canvas", (-0.38, 0.76, 0.05), (0.38, 0.76, 0.05), (0.38, 1.7, -0.06), (-0.38, 1.7, -0.06))
    p.far.quad("auto_canvas", (0.38, 0.76, 0.04), (-0.38, 0.76, 0.04), (-0.38, 1.7, -0.07), (0.38, 1.7, -0.07))
    p.far.quad("auto_petal_tint", (-0.3, 0.85, 0.042), (0.2, 0.85, 0.042), (0.2, 1.35, -0.015), (-0.3, 1.35, -0.015))
    p.far.rod("auto_wood_tint", (0, 0, -0.1), (0, 0.76, 0), 0.03, 3)
    p = K.part("auto_figure", tags="studio gallery")                 # a standing form of clay on a turntable, 1.7
    p.box("oak_dark", -0.3, 0, -0.3, 0.3, 0.7, 0.3)
    p.cyl("steel_dark", 0, 0, 0.7, 0.74, 0.26, n=9)
    p.lathe("auto_clay_grey", 0, 0, [(0.14, 0.74), (0.18, 0.95), (0.1, 1.15), (0.17, 1.35), (0.06, 1.5), (0.09, 1.62), (0, 1.72)], 8)
    p.solid(-0.3, -0.3, 0.3, 0.3, 1.6)
    p = K.part("auto_kiln", tags="studio")                           # round kiln with its lid shut
    p.cyl("auto_stainless", 0, 0, 0.15, 0.95, 0.42, n=10)
    p.cyl("steel_dark", 0, 0, 0, 0.15, 0.34, n=8, caps=False)
    p.cyl("auto_canvas", 0, 0, 0.95, 1.05, 0.43, n=10)
    p.box("plastic_grey", -0.13, 0.3, 0.4, 0.13, 0.75, 0.55)
    p.box("auto_led", -0.05, 0.6, 0.55, 0.05, 0.64, 0.555, "-z")
    p.solid(-0.43, -0.43, 0.43, 0.55, 1.05)
    p = K.part("auto_wheel", tags="studio")                          # potter's wheel with its stool
    p.box("auto_paint_tint", -0.32, 0.1, -0.32, 0.32, 0.5, 0.32)
    p.cyl("steel", 0, 0, 0.5, 0.56, 0.17, n=9)
    p.lathe("auto_clay_grey", 0, 0, [(0.09, 0.56), (0.13, 0.66), (0.09, 0.76)], 8)
    p.cyl("auto_wood_tint", 0, 0.62, 0.42, 0.46, 0.17, n=8)
    p.cyl("steel_dark", 0, 0.62, 0, 0.42, 0.03, n=5, caps=False)
    p.solid(-0.32, -0.32, 0.32, 0.8, 0.6)


# ---- workshops and garages -------------------------------------------------------------------------

def trade(K):
    p = K.part("auto_cylinders", "wall", tags="workshop gas")        # three gas bottles on a chain
    for k, c in enumerate(("auto_drum", "auto_moss", "plastic_grey")):
        x = -0.32 + 0.32 * k
        p.lathe(c, x, 0.18, [(0.12, 0), (0.12, 1.3), (0.05, 1.45), (0.04, 1.55)], 7, False)
        p.cyl("steel", x, 0.18, 1.55, 1.62, 0.05, n=5)
    p.box("steel", -0.5, 1.0, 0.31, 0.5, 1.03, 0.32)
    p.solid(-0.5, 0, 0.5, 0.33, 1.6)
    p = K.part("auto_weld", tags="workshop weld")                    # welding table under an extraction arm, a mask on it
    legs(p, "steel_dark", 1.2, 0.8, 0.84, 0.07)
    p.box("steel", -0.65, 0.84, -0.45, 0.65, 0.9, 0.45)
    p.box("auto_red", 0.8, 0.12, -0.3, 1.15, 0.85, 0.3)
    for z in (-0.2, 0.2):
        p.cyl("auto_tyre", 0.98, z, 0, 0.12, 0.05, n=6)
    p.rod("auto_tyre", (0.95, 0.8, 0.2), (0.4, 0.92, 0.2), 0.014, 4)
    p.lathe("plastic_black", -0.4, 0.15, [(0.13, 0.9), (0.15, 1.05), (0.08, 1.16), (0, 1.18)], 6)
    p.box("steel_dark", -0.1, 0.9, -0.2, 0.3, 0.98, -0.02)
    p.solid(-0.65, -0.45, 1.15, 0.45, 0.92)
    p = K.part("auto_arm", "wall", tags="workshop air")              # extraction arm from the wall
    p.box("steel_dark", -0.12, 2.1, 0, 0.12, 2.4, 0.1, "-z")
    p.rod("auto_paint_tint", (0, 2.25, 0.1), (0, 2.75, 0.75), 0.075, 7, True)
    p.rod("auto_paint_tint", (0, 2.75, 0.75), (0, 2.0, 1.25), 0.075, 7, True)
    p.cyl("auto_paint_tint", 0, 1.32, 1.75, 2.0, 0.2, 0.08, n=8, caps=False)
    p = K.part("auto_screen_weld", tags="workshop weld")             # red strip curtain on a frame, 2 m
    p.box("steel_dark", -1.0, 0, -0.2, -0.95, 0.04, 0.2)
    p.box("steel_dark", 0.95, 0, -0.2, 1.0, 0.04, 0.2)
    for x in (-0.99, 0.96):
        p.box("steel_dark", x, 0.04, -0.015, x + 0.03, 1.9, 0.015)
    p.box("steel_dark", -0.99, 1.87, -0.015, 0.99, 1.9, 0.015)
    for k in range(8):
        x = -0.95 + k * 0.238
        p.sheet("auto_dark_red", (x, 0.2, 0.01 * (k % 2)), (x + 0.23, 0.2, 0.01 * (k % 2)), (x + 0.23, 1.86, 0.01 * (k % 2)), (x, 1.86, 0.01 * (k % 2)))
    p.solid(-1.0, -0.04, 1.0, 0.04, 1.9)
    p = K.part("auto_tools", "wall", tags="workshop tools")          # board with hand tools, 1.8 x 0.9
    p.box("birch_ply", -0.9, 1.1, 0, 0.9, 2.05, 0.02, "-z")
    for k in range(7):
        x = -0.78 + k * 0.12
        p.box("steel", x, 1.6 - 0.03 * k, 0.02, x + 0.03, 1.92, 0.035, "-z")
        p.box("auto_red", x - 0.005, 1.5 - 0.03 * k, 0.02, x + 0.035, 1.6 - 0.03 * k, 0.045, "-z")
    for k in range(4):
        x = 0.15 + k * 0.17
        p.box("oak", x, 1.55, 0.02, x + 0.03, 1.9, 0.045, "-z")
        p.box("steel_dark", x - 0.05, 1.86, 0.02, x + 0.08, 1.93, 0.06, "-z")
    p.box("steel", -0.75, 1.2, 0.02, -0.2, 1.3, 0.03, "-z")
    p.box("auto_orange", -0.2, 1.18, 0.02, -0.05, 1.32, 0.05, "-z")
    for k in range(5):
        p.box(("auto_mustard", "auto_drum", "auto_red", "auto_moss", "plastic_grey")[k], 0.1 + 0.15 * k, 1.16, 0.02, 0.22 + 0.15 * k, 1.28, 0.14, "-z")
    p = K.part("auto_grinder", tags="workshop machine")
    p.box("steel_dark", -0.15, 0, -0.15, 0.15, 0.9, 0.15)
    p.rod("auto_machine", (-0.2, 1.05, 0), (0.2, 1.05, 0), 0.11, 8, True)
    for x in (-0.26, 0.26):
        p.rod("#77706A", (x - 0.02, 1.05, 0), (x + 0.02, 1.05, 0), 0.13, 9, True)
        p.box("auto_pane", x - 0.05, 1.18, 0.05, x + 0.05, 1.26, 0.16)
    p.solid(-0.3, -0.16, 0.3, 0.16, 1.25)
    p = K.part("auto_drill", tags="workshop machine")
    p.box("auto_machine", -0.22, 0, -0.3, 0.22, 0.08, 0.3)
    p.cyl("steel", 0, -0.15, 0.08, 1.55, 0.05, n=7)
    p.box("auto_machine", -0.2, 0.8, -0.12, 0.2, 0.85, 0.26)
    p.box("auto_machine", -0.13, 1.35, -0.32, 0.13, 1.75, 0.22)
    p.cyl("steel", 0, 0.12, 1.1, 1.35, 0.025, n=5)
    p.rod("steel", (0.13, 1.45, 0.08), (0.32, 1.35, 0.18), 0.012, 4)
    p.solid(-0.22, -0.32, 0.22, 0.3, 1.75)
    p = K.part("auto_bandsaw", tags="workshop machine")
    p.box("auto_machine", -0.32, 0, -0.25, 0.32, 0.75, 0.25)
    p.box("steel", -0.4, 0.95, -0.3, 0.35, 1.0, 0.35)
    p.box("auto_machine", -0.32, 0.75, -0.18, -0.2, 1.4, 0.18)
    p.rod("auto_machine", (-0.02, 1.6, -0.12), (-0.02, 1.6, 0.12), 0.3, 10, True)
    p.box("steel", 0.18, 1.0, -0.005, 0.2, 1.4, 0.015)
    p.box("auto_yellow", 0.1, 1.3, -0.04, 0.28, 1.38, 0.06)
    p.solid(-0.4, -0.3, 0.35, 0.35, 1.8)
    p = K.part("auto_printers", "wall", tags="workshop printer")     # three small 3-D printers on a bench, 2.2 wide
    p.box("birch_ply", -1.1, 0.84, 0, 1.1, 0.88, 0.7, "-z")
    for x in (-1.05, 1.0):
        p.box("steel_dark", x, 0, 0.05, x + 0.05, 0.84, 0.65)
    p.box("birch_ply", -1.0, 0.3, 0.05, 1.0, 0.33, 0.62)
    for k in range(4):
        p.cyl(("auto_orange", "auto_drum", "plastic_white", "auto_red")[k], -0.75 + k * 0.45, 0.35, 0.33, 0.4, 0.13, n=8)
    for k in range(3):
        x = -0.7 + 0.7 * k
        p.box("plastic_black", x - 0.23, 0.88, 0.1, x + 0.23, 0.96, 0.56, "-y")
        for a in (-0.22, 0.19):
            p.box("aluminium", x + a, 0.96, 0.28, x + a + 0.03, 1.42, 0.33, "-y+y")
        p.box("aluminium", x - 0.22, 1.39, 0.28, x + 0.22, 1.42, 0.33)
        p.box("aluminium", x - 0.2, 1.1 + 0.06 * k, 0.29, x + 0.2, 1.13 + 0.06 * k, 0.32)
        p.box("plastic_black", x - 0.05 + 0.04 * k, 1.05 + 0.06 * k, 0.3, x + 0.03 + 0.04 * k, 1.17 + 0.06 * k, 0.38)
        p.lathe(("auto_orange", "auto_teal", "plastic_white")[k], x, 0.36, [(0.08, 0.97), (0.05, 1.0 + 0.04 * k), (0.07, 1.02 + 0.05 * k)], 6)
    p.solid(-1.1, 0, 1.1, 0.7, 1.4)
    p = K.part("auto_hoist", "ceiling", tags="workshop crane")       # chain hoist under a beam
    p.box("auto_yellow", -0.25, -0.45, -0.15, 0.25, -0.1, 0.15)
    p.box("steel_dark", -0.12, -0.1, -0.05, 0.12, 0, 0.05)
    p.rod("steel", (0, -0.45, 0), (0, -1.6, 0), 0.012, 4)
    p.box("auto_red", -0.05, -1.75, -0.03, 0.05, -1.6, 0.03)
    p.rod("plastic_black", (0.2, -0.45, 0), (0.2, -2.0, 0), 0.008, 3)
    p.box("auto_yellow", 0.17, -2.15, -0.03, 0.23, -2.0, 0.03)
    p = K.part("auto_oil", "wall", tags="garage")                    # oil bar: drums on their side over a drip tray, 1.6 wide
    p.box("steel_dark", -0.8, 0, 0.05, 0.8, 0.12, 0.75)
    for k in range(2):
        for r in range(2):
            p.rod(("auto_drum", "auto_red", "auto_moss", "auto_mustard")[k * 2 + r], (-0.4 + 0.8 * k, 0.5 + r * 0.65, 0.05), (-0.4 + 0.8 * k, 0.5 + r * 0.65, 0.7), 0.28, 8, True)
            p.box("brass", -0.42 + 0.8 * k, 0.3 + r * 0.65, 0.7, -0.38 + 0.8 * k, 0.36 + r * 0.65, 0.8)
    for x in (-0.8, -0.02, 0.76):
        p.box("steel_dark", x, 0.12, 0.1, x + 0.04, 1.45, 0.14)
    p.solid(-0.8, 0, 0.8, 0.8, 1.45)
    p = K.part("auto_balancer", tags="garage tyres")                 # wheel balancer
    p.box("auto_paint_tint", -0.4, 0, -0.3, 0.4, 0.85, 0.3)
    p.box("plastic_black", -0.36, 0.85, -0.28, 0.36, 0.9, 0.28)
    p.rod("steel", (0.4, 0.75, 0), (0.62, 0.75, 0), 0.03, 6, True)
    p.rod("auto_tyre", (0.5, 0.75, 0), (0.7, 0.75, 0), 0.31, 10, True)
    p.box("screen", -0.3, 1.0, -0.2, 0.2, 1.3, -0.15)
    p.box("plastic_black", -0.08, 0.9, -0.24, 0.0, 1.05, -0.2)
    p.solid(-0.4, -0.32, 0.72, 0.32, 1.3)
    p = K.part("auto_changer", tags="garage tyres")                  # tyre changer
    p.box("auto_paint_tint", -0.35, 0, -0.4, 0.35, 0.45, 0.4)
    p.cyl("steel", 0, 0.05, 0.45, 0.55, 0.26, n=8)
    p.box("auto_paint_tint", -0.08, 0.45, -0.42, 0.08, 1.7, -0.26)
    p.box("steel_dark", -0.05, 1.55, -0.3, 0.05, 1.62, 0.3)
    p.rod("steel", (0, 1.62, 0.24), (0, 0.85, 0.24), 0.025, 5)
    p.solid(-0.38, -0.44, 0.38, 0.42, 1.6)
    p = K.part("auto_drain", tags="garage floor")                    # grating in the floor, 2.0 x 0.3
    p.box("steel_dark", -1.0, 0, -0.15, 1.0, 0.008, 0.15)
    for k in range(14):
        p.quad("plastic_black", (-0.95 + k * 0.137, 0.009, 0.12), (-0.87 + k * 0.137, 0.009, 0.12), (-0.87 + k * 0.137, 0.009, -0.12), (-0.95 + k * 0.137, 0.009, -0.12))
    p = K.part("auto_bollard", tags="garage parking")
    p.cyl("auto_yellow", 0, 0, 0, 1.0, 0.075, n=8)
    p.cyl("plastic_black", 0, 0, 0.7, 0.82, 0.077, n=8, caps=False)
    p.solid(-0.08, -0.08, 0.08, 0.08, 1.0)
    p = K.part("auto_van", tags="garage car")                        # delivery van, 5.2 long
    with p.at(ry=-90):
        p.slab("auto_paint_tint", [(-2.6, 0.35), (2.6, 0.35), (2.6, 0.95), (2.15, 1.2), (1.55, 2.05), (1.2, 2.2), (-2.6, 2.2)], -0.95, 0.95)
        for s in (-1, 1):
            q = [(2.0, 1.22), (1.5, 1.95), (0.95, 1.95), (0.95, 1.22)]
            pts = [(x, y, s * 0.955) for x, y in q]
            p.quad("auto_pane", *(pts if s > 0 else pts[::-1]))
            p.box("auto_red", -2.62, 1.0, s * 0.85 - 0.06, -2.58, 1.5, s * 0.85 + 0.06, "+x")
            p.box("laminate_white", 2.57, 0.65, s * 0.7 - 0.15, 2.615, 0.85, s * 0.7 + 0.15, "-x")
            for x in (-1.65, 1.7):
                p.rod("auto_tyre", (x, 0.34, s * 0.75), (x, 0.34, s * 0.97), 0.34, 10, True)
                p.rod("steel", (x, 0.34, s * 0.97), (x, 0.34, s * 0.975), 0.2, 8, True)
        p.quad("auto_pane", (2.17, 1.22, 0.86), (2.17, 1.22, -0.86), (1.59, 2.02, -0.8), (1.59, 2.02, 0.8))
        p.box("plastic_black", 2.56, 0.35, -0.9, 2.66, 0.6, 0.9, "-x")
        p.box("plastic_black", -2.66, 0.35, -0.9, -2.58, 0.55, 0.9, "+x")
    p.solid(-0.98, -2.65, 0.98, 2.65, 2.2)


# ---- shops -----------------------------------------------------------------------------------------

def sales(K):
    hues = ("auto_red", "auto_mustard", "auto_drum", "plastic_white", "auto_moss", "auto_orange", "auto_teal", "auto_plum", "auto_card")
    p = K.part("auto_shelf_goods", "wall", tags="shop shelf")        # 1.2 wide, five boards of packets
    p.box("auto_wood_tint", -0.6, 0, 0, 0.6, 2.15, 0.03, "-z")
    for x in (-0.6, 0.57):
        p.box("auto_wood_tint", x, 0, 0.03, x + 0.03, 2.15, 0.42, "-z")
    for k in range(5):
        y = 0.12 + k * 0.42
        p.box("auto_wood_tint", -0.57, y - 0.03, 0.03, 0.57, y, 0.42 - 0.03 * k, "-z-x+x")
        x, j = -0.55, 0
        while x < 0.42:
            w = (0.22, 0.3, 0.17, 0.26)[(j + k) % 4]
            p.box(hues[(j * 2 + k * 3) % 9], x, y, 0.06, min(x + w - 0.015, 0.56), y + (0.24, 0.3, 0.2, 0.27)[(j * 3 + k) % 4], 0.36 - 0.03 * k, "-z-y")
            x += w
            j += 1
    p.far.box("auto_wood_tint", -0.6, 0, 0, 0.6, 2.15, 0.3, "-z")
    for k in range(5):
        p.far.quad(hues[k * 2 % 9], (-0.55, 0.12 + k * 0.42, 0.302), (0.5, 0.12 + k * 0.42, 0.302), (0.5, 0.37 + k * 0.42, 0.302), (-0.55, 0.37 + k * 0.42, 0.302))
    p.solid(-0.6, 0, 0.6, 0.42, 2.1)
    p = K.part("auto_gondola", tags="shop shelf")                    # stands free, goods on both sides, 1.8 x 0.9 x 1.4
    p.box("laminate_white", -0.9, 0, -0.03, 0.9, 1.4, 0.03)
    for s in (-1, 1):
        with p.at(ry=0 if s > 0 else 180):
            for k in range(4):
                y, d = (0.1, 0.45, 0.8, 1.12)[k], (0.44, 0.38, 0.33, 0.28)[k]
                p.box("laminate_white", -0.9, y - 0.03, 0.03, 0.9, y, d, "-z")
                x, j = -0.87, 0
                while x < 0.7:
                    w = (0.3, 0.42, 0.24, 0.36)[(j + k) % 4]
                    p.box(hues[(j * 2 + k * 3 + (s > 0)) % 9], x, y, 0.05, min(x + w - 0.02, 0.88), y + (0.2, 0.26, 0.17, 0.23)[(j + 2 * k) % 4], d - 0.03, "-z-y")
                    x += w
                    j += 1
    p.far.box("laminate_white", -0.9, 0, -0.4, 0.9, 0.35, 0.4)
    p.far.box("auto_mustard", -0.88, 0.4, -0.36, 0.88, 0.7, 0.36, "-y")
    p.far.box("auto_drum", -0.88, 0.75, -0.31, 0.88, 1.35, 0.31, "-y")
    p.solid(-0.9, -0.45, 0.9, 0.45, 1.4)
    p = K.part("auto_rail_clothes", tags="shop clothes")             # rail 1.5 with clothes
    for x in (-0.75, 0.75):
        p.box("steel_dark", x - 0.015, 0, -0.015, x + 0.015, 1.45, 0.015)
        p.box("steel_dark", x - 0.02, 0, -0.28, x + 0.02, 0.03, 0.28)
    p.box("steel_dark", -0.75, 1.42, -0.015, 0.75, 1.45, 0.015)
    cloth = ("auto_cloth_blue", "auto_cloth_pale", "auto_cloth_red", "auto_cloth_grey", "auto_cloth_green", "auto_cloth_ochre", "auto_cloth_dark")
    for k in range(13):
        x, h = -0.66 + k * 0.11, 0.62 + 0.18 * ((k // 4) % 2)
        c = cloth[(k // 2 * 3) % 7]
        p.box(c, x - 0.025, 1.36 - h, -0.21, x + 0.025, 1.36, 0.21, "+y")
        p.quad(c, (x - 0.025, 1.36, 0.21), (x + 0.025, 1.36, 0.21), (x + 0.004, 1.41, 0.0), (x - 0.004, 1.41, 0.0))
        p.quad(c, (x + 0.025, 1.36, -0.21), (x - 0.025, 1.36, -0.21), (x - 0.004, 1.41, 0.0), (x + 0.004, 1.41, 0.0))
    p.far.box("auto_cloth_grey", -0.7, 0.65, -0.21, 0.7, 1.4, 0.21)
    p.solid(-0.78, -0.28, 0.78, 0.28, 1.45)
    p = K.part("auto_table_goods", tags="shop table")                # table with folded things in piles, 1.5 x 0.9
    p.box("auto_wood_tint", -0.75, 0.72, -0.45, 0.75, 0.77, 0.45)
    four(p, "auto_wood_tint", 1.4, 0.8, 0.72, 0.06)
    for i in range(4):
        for j in range(2):
            p.box(cloth[(i * 2 + j * 3) % 7], -0.68 + i * 0.355, 0.77, -0.38 + j * 0.42, -0.38 + i * 0.355, 0.83 + 0.04 * ((i + j) % 3), -0.06 + j * 0.42, "-y")
    p.far.box("auto_wood_tint", -0.75, 0.7, -0.45, 0.75, 0.77, 0.45)
    p.far.box("auto_cloth_pale", -0.66, 0.77, -0.36, 0.66, 0.88, 0.36, "-y")
    p.solid(-0.75, -0.45, 0.75, 0.45, 0.9)
    p = K.part("auto_figurine", tags="shop clothes")                 # dressed dummy
    p.cyl("steel_dark", 0, 0, 0, 0.02, 0.18, n=8)
    p.rod("steel_dark", (0, 0.02, 0), (0, 0.8, 0), 0.015, 4)
    p.lathe("fabric_tint", 0, 0, [(0.2, 0.62), (0.14, 0.98), (0.19, 1.25), (0.17, 1.4), (0.05, 1.47), (0.045, 1.55)], 8)
    p.solid(-0.2, -0.2, 0.2, 0.2, 1.5)
    p = K.part("auto_fridge", "wall", tags="shop food")              # glass-fronted, 1.2 wide
    p.box("auto_paint_tint", -0.6, 0, 0, 0.6, 2.0, 0.65, "-z+z")
    p.quad("laminate_white", (-0.56, 0.2, 0.1), (0.56, 0.2, 0.1), (0.56, 1.8, 0.1), (-0.56, 1.8, 0.1))
    p.box("auto_paint_tint", -0.6, 0, 0.6, 0.6, 0.2, 0.65, "-z")
    p.box("auto_paint_tint", -0.6, 1.8, 0.6, 0.6, 2.0, 0.65, "-z")
    for x in (-0.6, -0.025, 0.55):
        p.box("auto_paint_tint", x, 0.2, 0.6, x + 0.05, 1.8, 0.65, "-z")
    for r in range(4):
        y = 0.25 + r * 0.39
        p.box("aluminium", -0.56, y - 0.015, 0.1, 0.56, y, 0.55, "-z-x+x")
        for k in range(6):
            p.box(hues[(k // 2 * 2 + r * 3) % 9], -0.52 + k * 0.178, y, 0.38, -0.4 + k * 0.178, y + 0.25, 0.5, "-y-z")
    p.box("auto_led", -0.5, 1.77, 0.5, 0.5, 1.8, 0.56, "+y")
    p.light(0, 1.6, 0.8, 0.4)
    p.far.box("auto_paint_tint", -0.6, 0, 0, 0.6, 2.0, 0.5, "-z")
    p.far.quad("auto_teal", (-0.55, 0.25, 0.51), (0.55, 0.25, 0.51), (0.55, 1.75, 0.51), (-0.55, 1.75, 0.51))
    p.solid(-0.6, 0, 0.6, 0.66, 2.0)
    p = K.part("auto_show", tags="shop case")                        # glass case 1.2 x 0.6 with small things
    p.box("auto_wood_tint", -0.6, 0, -0.3, 0.6, 0.55, 0.3)
    p.box("steel_dark", -0.6, 0.55, -0.3, 0.6, 0.57, 0.3)
    p.box("glass", -0.59, 0.57, -0.29, 0.59, 1.0, 0.29, "-y+y")
    p.box("steel_dark", -0.6, 1.0, -0.3, 0.6, 1.02, 0.3, "-y+y")
    p.quad("glass", (-0.59, 1.015, 0.29), (0.59, 1.015, 0.29), (0.59, 1.015, -0.29), (-0.59, 1.015, -0.29))
    for k in range(6):
        p.box(hues[(k * 4) % 9], -0.5 + k * 0.18, 0.57, -0.15 + 0.12 * (k % 2), -0.4 + k * 0.18, 0.66 + 0.05 * (k % 3), 0.0 + 0.12 * (k % 2), "-y")
    p.solid(-0.6, -0.3, 0.6, 0.3, 1.02)
    p = K.part("auto_rug_roll", "wall", tags="shop")                 # rolls of cloth or carpet standing, 1.4 wide
    for k in range(6):
        p.cyl(("auto_cloth_red", "auto_cloth_blue", "auto_cloth_pale", "auto_cloth_ochre", "auto_cloth_green", "auto_cloth_grey")[k], -0.6 + k * 0.24, 0.16 + 0.05 * (k % 2), 0, 1.9 - 0.18 * (k * 2 % 3), 0.11, n=7)
    p.box("steel_dark", -0.72, 1.2, 0.3, 0.72, 1.24, 0.33)
    p.solid(-0.72, 0, 0.72, 0.34, 1.8)
    p = K.part("auto_window_stage", tags="shop window")              # low platform behind the glass, 1.8 x 0.8, with a few boxes
    p.box("auto_wood_tint", -0.9, 0, -0.4, 0.9, 0.22, 0.4)
    p.box("auto_petal_tint", -0.6, 0.22, -0.2, -0.2, 0.7, 0.2, "-y")
    p.box("fabric_tint2", 0.1, 0.22, -0.15, 0.55, 0.5, 0.25, "-y")
    p.lathe("auto_white_matt", -0.4, 0, [(0.05, 0.7), (0.14, 0.85), (0.06, 1.05)], 7)
    p.lathe("auto_petal_tint", 0.32, 0.05, [(0.08, 0.5), (0.13, 0.58), (0.05, 0.72)], 7)
    p.solid(-0.9, -0.4, 0.9, 0.4, 0.7)


# ---- to cook ---------------------------------------------------------------------------------------

def kitchen(K):
    p = K.part("auto_pantry", "wall", tags="kitchen office")         # tea kitchen 2.7: fridge, sink, wall cupboards
    p.box("auto_paint_tint", -0.7, 0.08, 0, 1.35, 0.88, 0.6, "-z+y")
    p.box("plastic_black", -0.7, 0, 0, 1.35, 0.08, 0.54, "-z+y")
    p.box("auto_wood_tint", -0.72, 0.88, 0, 1.37, 0.92, 0.63, "-z")
    p.box("laminate_white", -1.35, 0.02, 0, -0.72, 1.85, 0.66, "-z")
    p.box("steel_dark", -1.34, 1.2, 0.66, -0.73, 1.21, 0.662, "-z")
    p.box("steel", -0.8, 0.8, 0.66, -0.77, 1.15, 0.69, "-z")
    p.box("auto_paint_tint", -0.7, 1.45, 0, 1.35, 2.1, 0.34, "-z")
    for k in range(1, 4):
        x = -0.7 + 0.5125 * k
        p.box("steel_dark", x - 0.003, 0.1, 0.6, x + 0.003, 0.87, 0.602, "-z")
        p.box("steel_dark", x - 0.003, 1.46, 0.34, x + 0.003, 2.09, 0.342, "-z")
    p.quad("steel", (0.05, 0.922, 0.5), (0.55, 0.922, 0.5), (0.55, 0.922, 0.15), (0.05, 0.922, 0.15), (0.6, 0.6, 0.8, 0.8))
    p.box("chrome", 0.29, 0.92, 0.07, 0.31, 1.18, 0.09, "-y")
    p.box("chrome", 0.29, 1.16, 0.09, 0.31, 1.18, 0.28)
    p.box("plastic_black", 0.85, 0.92, 0.15, 1.3, 1.2, 0.5, "-y")
    p.box("auto_pane", 0.88, 0.95, 0.5, 1.15, 1.17, 0.503, "-z")
    p.box("plastic_black", -0.55, 0.92, 0.12, -0.33, 1.25, 0.4, "-y")
    p.cyl("plastic_white", -0.15, 0.3, 0.92, 1.0, 0.035, n=6)
    p.cyl("auto_red", -0.05, 0.38, 0.92, 1.0, 0.035, n=6)
    p.far.box("auto_paint_tint", -0.7, 0, 0, 1.35, 0.92, 0.62, "-z")
    p.far.box("laminate_white", -1.35, 0, 0, -0.72, 1.85, 0.66, "-z")
    p.far.box("auto_paint_tint", -0.7, 1.45, 0, 1.35, 2.1, 0.34, "-z")
    p.solid(-1.35, 0, 1.37, 0.66, 1.0)
    p.solid(-1.35, 0, -0.72, 0.66, 1.85)
    p = K.part("auto_steel_table", tags="kitchen")                   # 1.8 x 0.7 with a shelf and pans
    four(p, "steel_dark", 1.75, 0.65, 0.86, 0.04)
    p.box("steel", -0.9, 0.86, -0.35, 0.9, 0.9, 0.35)
    p.box("steel_dark", -0.86, 0.3, -0.31, 0.86, 0.32, 0.31)
    for k in range(3):
        p.cyl("auto_pan", -0.55 + k * 0.5, 0, 0.32, 0.5 + 0.06 * (k % 2), 0.17, n=8)
    p.box("plastic_white", -0.6, 0.9, -0.15, -0.15, 0.92, 0.18, "-y")
    p.cyl("auto_pan", 0.35, 0.05, 0.9, 0.99, 0.15, 0.19, n=9)
    p.box("auto_leaf", -0.5, 0.92, -0.05, -0.35, 0.97, 0.08, "-y")
    p.box("auto_red", -0.32, 0.92, 0.0, -0.24, 0.98, 0.08, "-y")
    p.far.box("auto_stainless", -0.9, 0.84, -0.35, 0.9, 0.9, 0.35)
    p.solid(-0.9, -0.35, 0.9, 0.35, 0.95)
    p = K.part("auto_range", "wall", tags="kitchen")                 # range of six flames with an oven, 1.2 wide
    p.box("auto_stainless", -0.6, 0.1, 0, 0.6, 0.9, 0.8, "-z")
    p.box("plastic_black", -0.55, 0.9, 0.05, 0.55, 0.93, 0.72, "-y")
    p.box("auto_stainless", -0.6, 0.9, 0, 0.6, 1.25, 0.05, "-z")
    p.box("auto_pane", -0.35, 0.3, 0.8, 0.35, 0.6, 0.805, "-z")
    p.box("steel", -0.4, 0.66, 0.8, 0.4, 0.69, 0.84, "-z")
    for k in range(6):
        p.box("plastic_black", -0.5 + k * 0.19, 0.78, 0.8, -0.45 + k * 0.19, 0.83, 0.83, "-z")
    p.cyl("auto_pan", -0.35, 0.25, 0.93, 1.15, 0.15, n=9)
    p.cyl("auto_pan", 0.3, 0.55, 0.93, 1.0, 0.16, n=9)
    p.rod("plastic_black", (0.3, 0.98, 0.7), (0.32, 1.0, 0.95), 0.014, 4)
    p.solid(-0.6, 0, 0.6, 0.83, 1.0)
    p = K.part("auto_hood", "ceiling", tags="kitchen")               # canopy 2.4 x 1.2, its rim 2.1 below a 3.0 ceiling
    p.box("auto_stainless", -1.2, -0.95, -0.6, 1.2, -0.75, 0.6, "+y-y")
    for a, b in (((-1.2, -0.6), (1.2, -0.6)), ((1.2, -0.6), (1.2, 0.6)), ((1.2, 0.6), (-1.2, 0.6)), ((-1.2, 0.6), (-1.2, -0.6))):
        p.quad("auto_stainless", (b[0], -0.75, b[1]), (a[0], -0.75, a[1]), (a[0] * 0.4, -0.3, a[1] * 0.4), (b[0] * 0.4, -0.3, b[1] * 0.4))
    p.box("auto_stainless", -0.48, -0.3, -0.24, 0.48, 0, 0.24, "-y+y")
    p.box("auto_led", -0.9, -0.93, -0.1, 0.9, -0.91, 0.1, "+y")
    p.quad("steel_dark", (-1.18, -0.9, -0.58), (1.18, -0.9, -0.58), (1.18, -0.9, 0.58), (-1.18, -0.9, 0.58))
    p.light(0, -1.0, 0, 1.0)
    p = K.part("auto_oven_tall", "wall", tags="kitchen")             # combi oven on a stand
    p.box("auto_stainless", -0.45, 0.55, 0, 0.45, 1.65, 0.78, "-z")
    p.box("steel_dark", -0.42, 0, 0.05, 0.42, 0.55, 0.72)
    p.box("auto_pane", -0.38, 0.65, 0.78, 0.18, 1.5, 0.79, "-z")
    p.box("screen", 0.24, 1.2, 0.78, 0.4, 1.45, 0.785, "-z")
    p.box("steel", 0.15, 0.8, 0.79, 0.18, 1.35, 0.83)
    p.solid(-0.45, 0, 0.45, 0.8, 1.65)
    p = K.part("auto_sink", "wall", tags="kitchen workshop")         # steel sink 1.5 wide, two bowls
    p.box("auto_stainless", -0.75, 0.84, 0, 0.75, 0.9, 0.62, "-z")
    p.box("auto_stainless", -0.75, 0.9, 0, 0.75, 1.15, 0.03, "-z")
    for x in (-0.36, 0.36):
        p.box("steel_dark", x - 0.3, 0.55, 0.08, x + 0.3, 0.84, 0.55, "+y")
        p.quad("steel_dark", (x - 0.28, 0.902, 0.54), (x + 0.28, 0.902, 0.54), (x + 0.28, 0.902, 0.12), (x - 0.28, 0.902, 0.12), (0.6, 0.6, 1, 1))
    for x in (-0.7, 0.66):
        for z in (0.05, 0.54):
            p.box("steel", x, 0, z, x + 0.04, 0.84, z + 0.04)
    p.rod("chrome", (0, 0.9, 0.08), (0, 1.3, 0.08), 0.014, 4)
    p.rod("chrome", (0, 1.3, 0.08), (0, 1.22, 0.32), 0.014, 4)
    p.solid(-0.75, 0, 0.75, 0.62, 0.95)
    p = K.part("auto_fridges", "wall", tags="kitchen")               # tall steel fridge, two doors, 1.35 wide
    p.box("auto_stainless", -0.68, 0.12, 0, 0.68, 2.05, 0.78, "-z")
    p.box("plastic_black", -0.64, 0, 0.05, 0.64, 0.12, 0.72)
    p.box("steel_dark", -0.004, 0.14, 0.78, 0.004, 1.85, 0.783, "-z")
    for x in (-0.08, 0.08):
        p.box("steel", x - 0.012, 0.9, 0.78, x + 0.012, 1.3, 0.83, "-z")
    p.box("exit_green", 0.35, 1.93, 0.78, 0.5, 1.98, 0.785, "-z")
    p.solid(-0.68, 0, 0.68, 0.8, 2.05)
