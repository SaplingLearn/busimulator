"""Step 1, inside Blender: the campus from OpenStreetMap, built by the blosm add-on (its free version).

    blender --background --python-exit-code 1 --python tools/blender/import_osm.py [-- --blend FILE] [--everything]

Writes the .osm file out of the repository's own map snapshot (snapshot_to_osm.py; no internet), lets
blosm build it in an empty scene and saves the .blend (default: tools/blender/out/campus.blend).
Buildings become one object each, named by their map object ("way/123") and carrying their map tags
as custom properties; streets become one curve object per kind.

blosm is only called, through its operator bpy.ops.blosm.import_data. Of what it can do, this uses
OpenStreetMap from a local file and nothing else: no Google 3D Tiles, no satellite pictures, no
terrain, no keys, no downloads.

A building without `height` and `building:levels` gets a height blosm draws by lot (4 to 6 storeys);
the seed is fixed so that every run draws the same.
"""
import argparse
import math
import random
import sys
from pathlib import Path

import bpy
from mathutils import Euler

sys.path.insert(0, str(Path(__file__).resolve().parent))
import campus  # noqa: E402
import snapshot_to_osm  # noqa: E402

HOW = """
The blosm add-on is not installed in this Blender (or is switched off). Its free version is at
https://prochitecture.gumroad.com/l/blender-osm ; docs/blender.md says how to install it."""


def find_blosm():
    """Switches blosm on if it is installed; returns its settings in the add-on preferences."""
    import addon_utils
    names = [m.__name__ for m in addon_utils.modules() if m.__name__.rsplit(".", 1)[-1] in ("blosm", "blender-osm")]
    for name in names:
        if name not in bpy.context.preferences.addons:
            addon_utils.enable(name)
    if not hasattr(bpy.context.scene, "blosm"):
        sys.exit(HOW)
    return next(bpy.context.preferences.addons[n].preferences for n in names if n in bpy.context.preferences.addons)


def run(osm, **layers):
    """One import; returns the collection blosm made."""
    s, before = bpy.context.scene.blosm, set(bpy.data.collections)
    s.dataType, s.osmSource, s.osmFilepath, s.mode = "osm", "file", str(osm), "3Dsimple"
    s.coordinatesAsFilter = s.loadMissingMembers = s.progressiveImport = False
    s.relativeToInitialImport = True
    for name in ("buildings", "water", "forests", "vegetation", "highways", "railways", "singleObject"):
        setattr(s, name, layers.get(name, False))
    random.seed(2026)
    if bpy.ops.blosm.import_data() != {"FINISHED"}:
        sys.exit("blosm did not finish; what it says is above.")
    new = [c for c in bpy.context.scene.collection.children if c not in before]
    made = next((c for c in new if c.name.startswith(osm.name)), None)
    if made is None:
        sys.exit("blosm made no collection")
    for c in new:                               # the cross-sections of its streets, already hidden
        if c is not made:
            bpy.context.scene.collection.children.unlink(c)
            made.children.link(c)
    return made


def credit():
    """The credit line, as a text in the file and as a property of the scene."""
    text = bpy.data.texts.get("CREDITS") or bpy.data.texts.new("CREDITS")
    text.from_string(campus.CREDIT_TEXT)
    text.use_fake_user = True
    bpy.context.scene["credit"] = campus.CREDIT


def open_on_campus():
    """What the window shows when the file is opened: the campus from the south-west, in its colours."""
    for screen in bpy.data.screens:
        for space in (s for area in screen.areas if area.type == "VIEW_3D" for s in area.spaces if s.type == "VIEW_3D"):
            space.clip_start, space.clip_end = 1, 20000
            space.shading.color_type = "TEXTURE"
            r = space.region_3d
            r.view_perspective, r.view_location, r.view_distance = "PERSP", (0, 0, 0), 900
            r.view_rotation = Euler((math.radians(58), 0, math.radians(-25))).to_quaternion()


def main():
    ask = argparse.ArgumentParser(prog="import_osm.py")
    ask.add_argument("--blend", type=Path, default=campus.OUT / "campus.blend")
    ask.add_argument("--everything", action="store_true")
    a, _ = ask.parse_known_args(campus.own_args())
    a.blend.parent.mkdir(parents=True, exist_ok=True)

    if bpy.app.background:
        bpy.ops.wm.read_homefile(use_empty=True)
    preferences = find_blosm()
    if not preferences.dataDir.strip():         # blosm refuses to start without a folder for downloads
        preferences.dataDir = str(a.blend.parent.resolve())
    osm = a.blend.with_suffix(".osm").resolve()
    print("Map file: %d nodes, %d ways, %d relations" % snapshot_to_osm.write(osm, a.everything))

    houses = run(osm, buildings=True)
    houses.name = campus.OSM_COLLECTION
    seen = 0
    for ob in houses.all_objects:
        if campus.REF in ob:
            ob.name = ob.data.name = ob[campus.REF]
            seen += 1
    streets = run(osm, highways=True, railways=True, singleObject=True)
    streets.name = "OpenStreetMap streets (blosm)"
    credit()
    open_on_campus()
    bpy.context.scene.name = "Campus"
    bpy.ops.wm.save_as_mainfile(filepath=str(a.blend.resolve()), compress=True)
    lat, lng = bpy.context.scene["lat"], bpy.context.scene["lon"]
    print(f"{seen} buildings and {len(streets.objects)} kinds of street round {lat:.6f}, {lng:.6f}: {a.blend} "
          f"({a.blend.stat().st_size / 1e6:.1f} MB)")


main()
