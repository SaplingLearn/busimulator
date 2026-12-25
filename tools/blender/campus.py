"""What the Blender tools share: the game's frame, the map snapshot, and the credit line.

Standard library only: snapshot_to_osm.py runs without Blender too. See docs/blender.md.

Two frames meet here. The game measures metres on a web-mercator plane scaled at its origin
(src/frame.js, the one place that says so: the numbers are read from there). The blosm add-on
measures metres on a transverse mercator plane (sphere of 6,378,137 m) round the middle of the
file it reads. Side by side the two drift apart by 2 m at the ends of the campus. to_blosm()
gives the longitude and latitude at which blosm puts a point exactly where the game has it.
"""
import gzip
import json
import math
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = Path(__file__).resolve().parent / "out"          # not committed
SNAPSHOT = ROOT / "tools" / "osm-snapshot"
GAME_GLB = ROOT / "public" / "models" / "buildings-charles-river.glb"
MANIFEST = ROOT / "public" / "data" / "building-models.json"
GROUND = ROOT / "public" / "data" / "ground.json"
CREDIT = "© OpenStreetMap contributors"
CREDIT_TEXT = f"""{CREDIT}

The map data in this file (building outlines, heights, roof shapes, streets) comes from
OpenStreetMap and is available under the Open Database Licence (ODbL) 1.0:
https://www.openstreetmap.org/copyright

Keep this credit visible with every picture or model made from it.
Independent fan project, not affiliated with Boston University.
"""

REF = "sim:ref"                 # tag and custom property that names the map object: "way/123", "relation/45"
OSM_COLLECTION = "OpenStreetMap (blosm)"
GAME_COLLECTION = "Game campus"
BLOSM_RADIUS = 6378137.0


def _frame():
    text = (ROOT / "src" / "frame.js").read_text(encoding="utf-8")
    origin = re.search(r"ORIGIN\s*=.*?lng:\s*([-\d.]+),\s*lat:\s*([-\d.]+)", text)
    girth = re.search(r"EARTH_CIRCUMFERENCE\s*=\s*([\d.eE+]+)", text)
    if not origin or not girth:
        sys.exit("tools/blender/campus.py: src/frame.js no longer says its origin or its circumference")
    return float(origin[1]), float(origin[2]), float(girth[1])


LNG0, LAT0, _GIRTH = _frame()
_K = _GIRTH / (2 * math.pi) * math.cos(math.radians(LAT0))


def _merc(lat):
    return math.log(math.tan(math.pi / 4 + math.radians(lat) / 2))


def to_local(lng, lat):
    """[lng, lat] -> metres east and north of the origin, as toLocal() of src/frame.js has them."""
    return math.radians(lng - LNG0) * _K, (_merc(lat) - _merc(LAT0)) * _K


def to_blosm(east, north):
    """Metres of the game -> the (lng, lat) that a transverse mercator plane round the origin maps back to them."""
    x, d = east / BLOSM_RADIUS, north / BLOSM_RADIUS + math.radians(LAT0)
    return (LNG0 + math.degrees(math.atan2(math.sinh(x), math.cos(d))),
            math.degrees(math.asin(math.sin(d) / math.cosh(x))))


def walkable(margin=0.0):
    """(west, south, east, north) of the game's map in metres, `margin` wider."""
    b = json.loads(GROUND.read_text(encoding="utf-8"))["bounds"]
    return b["minX"] - margin, -b["maxZ"] - margin, b["maxX"] + margin, -b["minZ"] + margin


def snapshot():
    """The saved map answers as one {(type, id): element}, sorted, each once."""
    found = {}
    for path in sorted(SNAPSHOT.glob("*.json.gz")):
        for el in json.loads(gzip.decompress(path.read_bytes())):
            found.setdefault((el["type"], el["id"]), el)
    if not found:
        sys.exit(f"No map data in {SNAPSHOT}")
    return dict(sorted(found.items()))


def number(value):
    """The number a map tag starts with ("12.5 m" -> 12.5), or None."""
    m = re.match(r"\s*(\d+(?:\.\d+)?)", str(value)) if value is not None else None
    return float(m[1]) if m else None


def own_args():
    """What stands behind `--` on Blender's command line, or this script's arguments without Blender."""
    if "--" in sys.argv:
        return sys.argv[sys.argv.index("--") + 1:]
    return [] if "bpy" in sys.modules else sys.argv[1:]
