"""The engine's own test building: three rooms on two floors, a stair, a lift, doors and windows.

It proves the pipeline (tools/test_interiors.mjs, docs/plan-interiors.md) and shows every call once.
TEST: another module that lists this building takes it over.
"""
TEST = True
BUILDINGS = {"way/29936567"}


def parts(K):
    p = K.part("test_chair", tags="seat")
    for x in (-0.19, 0.19):
        for z in (-0.19, 0.19):
            p.box("oak", x - 0.018, 0, z - 0.018, x + 0.018, 0.44 if z > 0 else 0.86, z + 0.018, "" if z < 0 else "+y")
    p.box("fabric_tint", -0.22, 0.44, -0.21, 0.22, 0.48, 0.22)
    for y in (0.6, 0.74):
        p.box("oak", -0.172, y, -0.2, 0.172, y + 0.06, -0.18)
    p.tint("fabric_tint")
    p.solid(-0.22, -0.22, 0.22, 0.22, 0.86)
    p.far.box("fabric_tint", -0.22, 0.3, -0.21, 0.22, 0.48, 0.22)
    p.far.box("oak", -0.2, 0.48, -0.21, 0.2, 0.86, -0.18)
    p = K.part("test_table", tags="table")
    p.chamfer_box("oak", -0.7, 0.71, -0.42, 0.7, 0.75, 0.42)
    for x in (-0.62, 0.62):
        for z in (-0.34, 0.34):
            p.box("oak", x - 0.03, 0, z - 0.03, x + 0.03, 0.71, z + 0.03, "+y")
    p.solid(-0.7, -0.42, 0.7, 0.42, 0.75)
    p.far.box("oak", -0.7, 0.68, -0.42, 0.7, 0.75, 0.42)
    p = K.part("test_sofa", tags="seat")
    p.chamfer_box("fabric_tint", -1.0, 0.08, -0.42, 1.0, 0.42, 0.42, 0.03)
    p.chamfer_box("fabric_tint", -1.0, 0.42, -0.42, 1.0, 0.82, -0.2, 0.04)
    for s in (-1, 1):
        p.chamfer_box("fabric_tint", min(s * 0.84, s), 0.08, -0.42, max(s * 0.84, s), 0.6, 0.42, 0.03)
        p.chamfer_box("fabric_tint2", min(s * 0.02, s * 0.82), 0.42, -0.2, max(s * 0.02, s * 0.82), 0.53, 0.44, 0.03)
    p.tint("fabric_tint")
    p.tint("fabric_tint2")
    p.solid(-1.0, -0.42, 1.0, 0.44, 0.8)
    p.far.box("fabric_tint", -1, 0, -0.42, 1, 0.5, 0.42)
    p.far.box("fabric_tint", -1, 0.5, -0.42, 1, 0.82, -0.2)
    p = K.part("test_shelf", mount="wall", tags="storage")
    p.box("oak", -0.5, 0, 0, -0.47, 2.0, 0.3)
    p.box("oak", 0.47, 0, 0, 0.5, 2.0, 0.3)
    p.quad("oak_dark", (-0.47, 0, 0.01), (0.47, 0, 0.01), (0.47, 2, 0.01), (-0.47, 2, 0.01), shade=(0.7, 0.7, 0.8, 0.8))
    for k in range(6):
        y = 0.08 + 0.38 * k
        p.box("oak", -0.47, y, 0.01, 0.47, y + 0.024, 0.29, "-x+x-z")
        if k < 5:
            p.box("books", -0.46, y + 0.024, 0.04, 0.3 - 0.12 * (k % 3), y + 0.28, 0.24, "-y-x-z")
    p.solid(-0.5, 0, 0.5, 0.3, 2.0)
    p.far.box("books", -0.5, 0, 0, 0.5, 2.0, 0.28)
    p = K.part("test_pendant", mount="ceiling", tags="lamp")
    p.rod("iron_black", (0, 0, 0), (0, -0.55, 0), 0.008, 4)
    p.lathe("lamp_warm", 0, 0, [(0, -0.85), (0.12, -0.8), (0.16, -0.7), (0.12, -0.6), (0.03, -0.55)], 10)
    p.light(0, -0.7, 0, 1.6)
    p.far.lathe("lamp_warm", 0, 0, [(0, -0.85), (0.16, -0.7), (0.03, -0.55)], 6)
    p = K.part("test_radiator", mount="wall", tags="heating")
    for k in range(12):
        p.box("trim_white", -0.47 + 0.08 * k, 0.1, 0.03, -0.41 + 0.08 * k, 0.7, 0.13)
    p.solid(-0.5, 0, 0.5, 0.14, 0.7)
    p.far.box("trim_white", -0.47, 0.1, 0.03, 0.47, 0.7, 0.13)


def build(I, b):
    I.floor(0)
    I.floor(1, h=2.8)
    front = min(max(0.4, b.doors[0].v + 0.36), 2.6)          # the hall begins behind the door, wherever that stands
    hall = I.room("hall", 0, rect=(6.2, front, 16.2, 11.0), floor_mat="checker_bw", wall_mat="paint_cream", crown="trim_white", dado=("wood_panel", 1.0), lamps="always")
    lounge = I.room("lounge", 0, rect=(0.62, 0.4, 6.05, 11.0), floor_mat="oak_boards", wall_mat="paint_sage", crown="trim_white")
    upper = I.room("reading room", 1, rect=(0.62, 0.4, 16.2, 11.0), floor_mat="parquet", wall_mat="paint_blue", crown="trim_white")
    I.entry(hall, 0)
    I.door(hall, lounge, at=3.2, leaf="door_panel")
    I.opening(hall, lounge, at=8.0, w=2.4, h=2.6)
    I.stair(hall, upper, (13.6, 3.6, 15.9, 9.0), up="back", kind="dogleg", turn="left")
    I.lift((8.0, 11.2, 9.7, 12.8), [(0, hall), (1, upper)])
    I.sign(hall, "back", 7.0, 2.2, 0.9, 0.24, "LIFT")
    I.shut_door(hall, "back", 12.0, leaf="door_steel", sign="WC")
    for u, v in ((9.0, 3.0), (9.0, 8.0)):
        I.ceil_put(hall, "test_pendant", u, v)
    for v in (3.0, 8.0):
        I.ceil_put(lounge, "test_pendant", 3.3, v)
    for u in (3.0, 7.0, 11.0):
        for v in (3.0, 8.0):
            I.ceil_put(upper, "test_pendant", u, v)
    I.put(lounge, "test_table", 3.2, 8.2)
    for u in (2.8, 3.6):
        I.put(lounge, "test_chair", u, 7.45, 180, tint="#884433")
        I.put(lounge, "test_chair", u, 8.95, 0, tint="#335577")
    I.put(lounge, "test_sofa", 3.4, 2.4, 90, tint="#5a6e5a", tint2="#7a8e74")
    I.wall_put(lounge, "test_shelf", "back", 1.5)
    I.wall_put(lounge, "test_shelf", "back", 2.55)
    I.wall_put(lounge, "test_radiator", "left", 5.0)
    I.wall_put(hall, "test_radiator", "left", 5.2)
    I.item(hall, (9.4, 6.2, 0, 11.4, 6.8, 1.05), "walnut")
    I.item(hall, (9.35, 6.15, 1.05, 11.45, 6.85, 1.1), "marble")
    for u in (3.0, 7.0):
        I.put(upper, "test_table", u, 6.0)
        I.put(upper, "test_chair", u, 5.25, 180, tint="#884433")
        I.put(upper, "test_chair", u, 6.75, 0, tint="#884433")
    # a round hole, a stage one comes on to by a door of its own, a row of chairs
    I.round_void(hall, upper, (10.4, 4.6), 1.5)
    side = I.room("side room", 1, rect=(6.4, 11.15, 7.8, 13.2), y=upper.y + 0.6, h=2.2, floor_mat="oak_boards", wall_mat="paint_cream", lamps="always")
    I.platform(upper, (3.2, 9.4, 7.8, 11.0), upper.y + 0.6, "oak_boards")
    I.steps(upper, (2.0, 9.4, 3.2, 11.0), upper.y, upper.y + 0.6, up="right")
    I.door(side, upper, at=7.1, leaf="door_panel", y=upper.y + 0.6, into=side)
    I.ceil_put(side, "test_pendant", 7.1, 12.2)
    I.row(upper, "test_chair", (3.4, 8.4), (7.4, 8.4), 7, 180, tint="#335577")
    for v in (3.0, 4.05, 5.1):
        I.wall_put(upper, "test_shelf", "right", v - 1.6)
