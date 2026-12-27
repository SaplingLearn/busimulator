"""Materials of rooms and built-in things (docs/plan-interiors.md, "Materials").

M(rgb, kind, scale, tone, gloss, glow, glow_on): a flat sRGB colour and how its surface is drawn. The
kinds are drawn in the shader of src/interiors-material.js at real size; each averages to the flat
colour. KINDS there and here must be in the same order.
"""
import collections

KINDS = ("plain", "plaster", "boards", "boards_u", "herringbone", "tile", "tile_brick", "checker", "carpet", "fabric", "terrazzo", "stone",
         "brick", "block", "concrete", "grid", "wood", "metal", "books", "glass")
GLOW = ("lamp", "always", "screen", "day")       # day: with the light outdoors (coloured glass seen from inside)

Mat = collections.namedtuple("Mat", "rgb kind scale tone gloss glow glow_on")


def M(rgb, kind="plain", scale=1.0, tone=0.0, gloss=0.0, glow=0.0, glow_on="lamp"):
    if isinstance(rgb, str):
        rgb = hex_rgb(rgb)
    if kind not in KINDS or glow_on not in GLOW:
        raise ValueError(f"no surface kind {kind!r} or glow_on {glow_on!r}")
    return Mat(tuple(int(round(c)) for c in rgb), kind, float(scale), float(tone), float(gloss), float(glow), glow_on)


def hex_rgb(s):
    s = s.lstrip("#")
    return tuple(int(s[i:i + 2], 16) for i in (0, 2, 4))


MATERIALS = {
    # paint and plaster
    "paint_white": M((236, 234, 228), "plaster"), "paint_cream": M((229, 220, 199), "plaster"), "paint_grey": M((196, 197, 196), "plaster"),
    "paint_sage": M((178, 189, 170), "plaster"), "paint_blue": M((174, 190, 204), "plaster"), "paint_yellow": M((232, 214, 162), "plaster"),
    "paint_rose": M((214, 188, 178), "plaster"), "paint_dark": M((92, 96, 102), "plaster"), "plaster_white": M((240, 238, 233), "plaster"),
    "ceiling_white": M((242, 241, 238), "plaster"), "ceiling_grid": M((236, 236, 232), "grid", 0.6),
    "trim_white": M((240, 239, 234), gloss=0.15), "trim_cream": M((232, 224, 206), gloss=0.15), "trim_grey": M((150, 152, 152), gloss=0.15),
    "trim_dark": M((58, 46, 40), gloss=0.2), "trim_black": M((38, 38, 40), gloss=0.2),
    # woods
    "oak": M((178, 134, 86), "wood", gloss=0.12), "oak_light": M((204, 167, 118), "wood", gloss=0.12), "oak_dark": M((124, 84, 50), "wood", gloss=0.15),
    "walnut": M((98, 66, 45), "wood", gloss=0.18), "mahogany": M((110, 55, 38), "wood", gloss=0.2), "cherry": M((148, 84, 52), "wood", gloss=0.18),
    "pine": M((220, 184, 132), "wood", gloss=0.08), "maple": M((216, 183, 139), "wood", gloss=0.15), "birch_ply": M((214, 186, 142), "wood", gloss=0.08),
    "stair_wood": M((158, 114, 72), "wood", gloss=0.12),
    # floors
    "oak_boards": M((182, 140, 92), "boards", 0.083, 0.10, 0.18), "oak_boards_dark": M((122, 84, 54), "boards", 0.083, 0.10, 0.2),
    "pine_boards": M((204, 164, 110), "boards", 0.14, 0.09, 0.1), "maple_strip": M((214, 180, 132), "boards", 0.057, 0.07, 0.3),
    "parquet": M((166, 122, 78), "herringbone", 0.07, 0.12, 0.2), "carpet_grey": M((122, 124, 128), "carpet"), "carpet_blue": M((70, 86, 112), "carpet"),
    "carpet_red": M((124, 46, 44), "carpet"), "carpet_green": M((74, 92, 78), "carpet"), "carpet_beige": M((176, 162, 138), "carpet"),
    "tile_white": M((230, 230, 226), "tile", 0.15, 0.02, 0.35), "tile_grey": M((158, 160, 160), "tile", 0.3, 0.04, 0.2), "tile_dark": M((78, 80, 84), "tile", 0.45, 0.04, 0.25),
    "tile_subway": M((236, 236, 230), "tile_brick", 0.076, 0.02, 0.4), "checker_bw": M((136, 134, 130), "checker", 0.305, 0.72, 0.3),
    "vinyl_grey": M((168, 168, 162), "tile", 0.305, 0.03, 0.15), "terrazzo": M((196, 190, 178), "terrazzo", 1.0, 0.3, 0.35),
    "marble": M((224, 221, 213), "stone", 0.6, 0.4, 0.4), "marble_dark": M((72, 76, 74), "stone", 0.6, 0.5, 0.4), "limestone_floor": M((200, 191, 172), "stone", 0.6, 0.15, 0.1),
    "slate_floor": M((74, 80, 82), "stone", 0.45, 0.2, 0.1), "concrete": M((166, 163, 157), "concrete", gloss=0.05), "concrete_polished": M((150, 148, 143), "concrete", gloss=0.35),
    "rubber_black": M((46, 46, 48), "carpet"), "mat_dark": M((58, 56, 54), "carpet"),
    # walls
    "brick_red": M((146, 78, 62), "brick"), "brick_buff": M((188, 160, 122), "brick"), "brick_white": M((226, 222, 214), "brick"), "block_white": M((226, 226, 220), "block"),
    "limestone": M((207, 198, 178), "stone", 0.5, 0.08), "wood_panel": M((142, 98, 62), "wood", gloss=0.15),
    # metals, plastics, cloth, paper
    "steel": M((164, 168, 171), "metal", gloss=0.45), "steel_dark": M((92, 96, 102), "metal", gloss=0.4), "stainless": M((188, 192, 194), "metal", gloss=0.55),
    "chrome": M((208, 213, 216), gloss=0.8), "brass": M((186, 150, 80), gloss=0.6), "bronze": M((92, 72, 52), gloss=0.4), "iron_black": M((40, 40, 42), gloss=0.25),
    "aluminium": M((190, 193, 195), "metal", gloss=0.4), "plastic_black": M((38, 38, 40), gloss=0.2), "plastic_white": M((236, 236, 232), gloss=0.2),
    "plastic_grey": M((142, 145, 148), gloss=0.15), "laminate_white": M((232, 231, 226), gloss=0.25), "laminate_grey": M((186, 188, 188), gloss=0.2),
    # a name that ends in _tint takes put(..., tint=), one in _tint2 takes tint2=
    "fabric_tint": M((150, 150, 150), "fabric"), "fabric_tint2": M((170, 160, 146), "fabric"), "paint_tint": M((160, 160, 160)), "wood_tint": M((160, 120, 80), "wood", gloss=0.12), "fabric_grey": M((122, 125, 130), "fabric"), "fabric_blue": M((58, 84, 124), "fabric"),
    "fabric_red": M((150, 48, 46), "fabric"), "leather_brown": M((92, 60, 43), gloss=0.2), "leather_black": M((44, 42, 42), gloss=0.25), "linen": M((224, 216, 199), "fabric"),
    "paper": M((240, 236, 224)), "books": M((112, 84, 66), "books"), "porcelain": M((245, 245, 242), gloss=0.5), "mirror": M((186, 200, 206), gloss=1.0),
    "glass": M((206, 222, 222), "glass", gloss=0.8), "glass_frosted": M((226, 234, 234), "glass", 0.6, gloss=0.3), "cork": M((188, 146, 98)),
    # doors
    "door_panel": M((238, 237, 231), gloss=0.15), "door_wood": M((160, 116, 74), "wood", gloss=0.15), "door_oak": M((178, 134, 86), "wood", gloss=0.15),
    "door_dark": M((66, 46, 36), "wood", gloss=0.2), "door_steel": M((140, 146, 150), gloss=0.2), "door_glass": M((206, 222, 222), "glass", gloss=0.8),
    # things that shine
    "screen": M((40, 58, 78), glow=0.6, glow_on="screen", gloss=0.5), "lamp_warm": M((255, 240, 206), glow=1.0), "lamp_white": M((246, 248, 244), glow=1.0),
    "lamp_always": M((246, 248, 244), glow=1.0, glow_on="always"), "exit_green": M((30, 170, 96), glow=0.8, glow_on="always"), "exit_red": M((214, 40, 34), glow=0.8, glow_on="always"),
    # coloured glass: shines with the daylight behind it, dark at night (tools/interiors/_glass.py)
    "stained_blue": M((52, 92, 190), "glass", 0.6, glow=1.5, glow_on="day"), "stained_navy": M((34, 56, 128), "glass", 0.6, glow=1.5, glow_on="day"),
    "stained_red": M((190, 44, 44), "glass", 0.6, glow=1.4, glow_on="day"), "stained_gold": M((226, 172, 66), "glass", 0.6, glow=1.1, glow_on="day"),
    "stained_green": M((66, 138, 82), "glass", 0.6, glow=1.2, glow_on="day"), "stained_pale": M((222, 230, 226), "glass", 0.6, glow=0.8, glow_on="day"),
    "stained_lead": M((26, 26, 30), "glass", 0.6),
    # plants
    "plant_green": M((72, 112, 58)), "soil": M((62, 46, 36)),
}
