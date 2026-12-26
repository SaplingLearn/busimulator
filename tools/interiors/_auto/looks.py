"""How a building of this group looks inside: finishes by kind of room, colours, columns, lamps. Every building changes some
of it with look(...), so that no two are alike. The kinds of room ("cat" of a use): hall way stair class studio shop sale
office wash garage stage kitchen store."""

LOOK = {
    "floor": {"hall": "auto_floor_terrazzo", "way": "auto_floor_college", "stair": "auto_floor_pale", "class": "auto_vinyl_studio", "studio": "auto_floor_grey", "shop": "auto_floor_pale", "sale": "auto_floor_ply",
              "office": "auto_carpet_slate", "wash": "tile_grey", "garage": "auto_floor_grey", "stage": "auto_floor_black", "kitchen": "tile_dark", "store": "auto_floor_grey"},
    "wall": {"hall": "paint_white", "way": "paint_white", "stair": "paint_white", "class": "paint_white", "studio": "plaster_white", "shop": "auto_brick_painted", "sale": "paint_white", "office": "paint_white",
             "wash": "tile_white", "garage": "auto_brick_painted", "stage": "auto_black", "kitchen": "tile_subway", "store": "paint_grey"},
    "ceil": {"hall": "auto_ceiling_open", "way": "ceiling_white", "stair": "ceiling_white", "class": "ceiling_white", "studio": "auto_ceiling_open", "shop": "auto_ceiling_open", "sale": "auto_ceiling_open",
             "office": "auto_ceiling_open", "wash": "ceiling_white", "garage": "auto_ceiling_open", "stage": "auto_ceiling_dark", "kitchen": "ceiling_white", "store": "auto_ceiling_open"},
    "low_ceiling": "ceiling_grid",
    "skirting": {"office": "trim_grey", "hall": "auto_floor_dark", "wash": "tile_grey", "garage": "steel_dark", "shop": "steel_dark", "stage": "trim_black", "store": "steel_dark"},
    "dado": {}, "accents": {}, "window_trim": "trim_white",
    "entry_frame": "trim_dark", "frame": "trim_grey", "frame_steel": "steel_dark", "leaf": "door_wood", "leaf_glass": "steel_dark", "leaf_fire": "door_steel", "glimpse_frame": "trim_dark",
    "rail": "steel", "stair": "concrete", "stair_side": "paint_white",
    # columns: what they are like, how thick; beams; pipes and ducts
    "columns": "square", "column": 0.42, "column_mat": "plaster_white", "beams": "concrete", "beam_mat": "auto_ceiling_open", "duct": "auto_duct", "pipe": "auto_pipe_red",
    # lamps by kind of room: part, metres between them along and across, colour
    "lamp": {"hall": ("auto_globe", 4.5, 4.5, None), "way": ("auto_down", 2.8, 2.8, None), "stair": ("auto_strip", 4.0, 4.0, None), "class": ("auto_strip", 3.2, 2.6, None), "studio": ("auto_strip", 3.6, 3.0, None),
             "shop": ("auto_bay", 4.8, 4.8, "#4C5358"), "sale": ("auto_track", 3.2, 3.0, None), "office": ("auto_line", 4.0, 3.2, None), "wash": ("auto_down", 2.0, 2.0, None), "garage": ("auto_strip", 5.0, 4.4, None),
             "stage": ("auto_track", 3.4, 3.2, None), "kitchen": ("auto_strip", 3.6, 3.4, None), "store": ("auto_strip", 4.0, 3.6, None)},
    "heating": "auto_convect", "radiator": "#E6E2D8", "blinds": "roller", "blind": "#D9D5C8",
    # colours that rooms choose from
    "seats": ("#41607E", "#7D8A6A", "#B5673E", "#6A6F75"), "woods": ("#B08655", "#8A6242"), "paints": ("#5F7480", "#D8D4C8", "#8C5B48"), "pots": ("#B9663F", "#DDD6C6", "#4C6A6E", "#C99A3B"), "metal": "#4A4E52",
    "frame_pic": "#3A322A",
}


def look(**k):
    """LOOK with changes; a dict in it is changed entry by entry."""
    out = {a: dict(b) if isinstance(b, dict) else b for a, b in LOOK.items()}
    for a, b in k.items():
        if isinstance(b, dict) and isinstance(out.get(a), dict):
            out[a].update(b)
        else:
            out[a] = b
    return out
