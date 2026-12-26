"""Step 3, inside Blender: blosm's campus against the game's, building by building.

    blender --background --python-exit-code 1 --python tools/blender/compare.py [-- --blend FILE] [--out FOLDER]

Looks straight down on both models over every mapped building and measures what is there: how high, how
much of the roof slopes and which way. Then reads the building's map tags. A row comes out only where
the TAGS say something (height, building:levels, roof:shape, roof:height, building:part) that the
game's model does not show; what blosm makes up for a building without tags is never held against the
game. Writes differences.csv (every row, most visible first), differences.md (the same as a table to
read) and buildings.csv (the measurements of all buildings).

`seen` counts the points of Commonwealth Avenue, one every 20 m at eye height, from which the building's
eaves or roof are in sight within 400 m, past the game's own buildings; `seen from the river` the same
for the path along the Charles, within 700 m. `source` says "by hand" where the generator names the
building (a model of its own, a height from a filing, a style from a photograph). There the map is the
weaker source: such a row is a question, not a mistake, and stands in a table of its own.
"""
import argparse
import csv
import json
import math
import re
import sys
from collections import defaultdict
from pathlib import Path

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

sys.path.insert(0, str(Path(__file__).resolve().parent))
import campus  # noqa: E402

AVENUE, RIVER = ("Commonwealth Avenue",), ("Dr. Paul Dudley White Path",)
DOWN, SKY = Vector((0, 0, -1)), 400.0
PITCHED = {"gabled", "hipped", "half-hipped", "pyramidal", "gambrel", "mansard", "saltbox", "quadruple_saltbox", "skillion",
           "round", "dome", "onion", "cone", "crosspitched", "sawtooth"}
STEEP_RIM = {"mansard", "quadruple_saltbox"}        # steep at the edges, flat or nearly flat on top
MINOR = {"garage", "garages", "shed", "hut", "carport", "kiosk", "service", "roof", "grandstand", "bridge", "guardhouse", "container",
         "tent", "outbuilding", "ruins", "construction", "train_station", "gatehouse"}      # left out of the game on purpose
MINOR_USE = {"shelter", "bicycle_parking", "parking_entrance", "toilets", "fuel"}


# ---- the map ---------------------------------------------------------------------------------------

def stitch(lines):
    """Member ways joined end to end into closed rings."""
    lines, rings = [list(x) for x in lines if len(x) > 1], []
    while lines:
        ring = lines.pop()
        while ring[0] != ring[-1]:
            k = next((i for i, x in enumerate(lines) if ring[-1] in (x[0], x[-1])), None)
            if k is None:
                break
            more = lines.pop(k)
            ring += more[1:] if more[0] == ring[-1] else more[-2::-1]
        if len(ring) > 3 and ring[0] == ring[-1]:
            rings.append(ring[:-1])
    return rings


def outline(el):
    """(outer rings, inner rings) in the game's metres."""
    def line(geometry):
        return [campus.to_local(p["lon"], p["lat"]) for p in geometry]
    if el["type"] == "way":
        return stitch([line(el["geometry"])]), []
    if el["type"] != "relation":
        return [], []
    by = defaultdict(list)
    for m in el["members"]:
        if m.get("geometry"):
            by["inner" if m["role"] == "inner" else "outer" if m["role"] in ("outer", "", "outline") else m["role"]].append(line(m["geometry"]))
    return stitch(by["outer"]), stitch(by["inner"])


def area(ring):
    return abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(ring, ring[1:] + ring[:1]))) / 2


def inside(p, rings):
    odd = False
    for ring in rings:
        for a, b in zip(ring, ring[1:] + ring[:1]):
            if (a[1] > p[1]) != (b[1] > p[1]) and p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]:
                odd = not odd
    return odd


def edge(p, rings):
    """Metres from a point to the nearest side."""
    best = 1e9
    for ring in rings:
        for a, b in zip(ring, ring[1:] + ring[:1]):
            dx, dy = b[0] - a[0], b[1] - a[1]
            t = max(0.0, min(1.0, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy or 1)))
            best = min(best, math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy))
    return best


def grid(rings, count=260):
    """Points inside, evenly spread, off the edges (where parapets and gutters are) if there is room."""
    xs, ys = [p[0] for r in rings for p in r], [p[1] for r in rings for p in r]
    step = max(0.6, math.sqrt(max(4.0, sum(map(area, rings))) / count))
    points, x = [], min(xs) + step / 2
    while x < max(xs):
        y = min(ys) + step / 2
        while y < max(ys):
            if inside((x, y), rings):
                points.append((x, y))
            y += step
        x += step
    inner = [p for p in points if edge(p, rings) > 1.0]
    return inner if len(inner) >= max(6, len(points) // 5) else points


def rim(rings):
    """Points just inside the sides, where a mansard roof is steep."""
    points = []
    for ring in rings:
        for a, b in zip(ring, ring[1:] + ring[:1]):
            length = math.dist(a, b)
            if length < 2.5:
                continue
            nx, ny = (b[1] - a[1]) / length, (a[0] - b[0]) / length
            for t in ((0.3, 0.7) if length < 12 else (0.15, 0.4, 0.6, 0.85)):
                for deep in (0.5, 1.0):
                    for sign in (1, -1):
                        p = a[0] + (b[0] - a[0]) * t + nx * deep * sign, a[1] + (b[1] - a[1]) * t + ny * deep * sign
                        if inside(p, rings):
                            points.append(p)
    return points


# ---- the models ------------------------------------------------------------------------------------

def world(ob):
    """Where an object stands; matrix_world is not kept up for hidden ones."""
    return world(ob.parent) @ ob.matrix_parent_inverse @ ob.matrix_basis if ob.parent else ob.matrix_basis.copy()


def tree(collection):
    verts, faces = [], []
    for ob in bpy.data.collections[collection].all_objects:
        if ob.type != "MESH":
            continue
        n, m = len(verts), world(ob)
        verts.extend(m @ v.co for v in ob.data.vertices)
        faces.extend([n + i for i in p.vertices] for p in ob.data.polygons)
    return BVHTree.FromPolygons(verts, faces)


def sloping(hit):
    return hit[0] and hit[0].z > 1.0 and 0.15 < abs(hit[1].z) < 0.985


def look(bvh, points, edges=()):
    """What a model shows from above: top and body height, share of the roof that slopes, its kind."""
    hits = [bvh.ray_cast(Vector((*p, SKY)), DOWN) for p in points]
    z = [h[0].z if h[0] else 0.0 for h in hits]
    there = sorted(v for v in z if v > 1.0)
    out = {"cover": len(there) / len(points), "top": 0.0, "mid": 0.0, "low": 0.0, "slope": 0.0, "rim": 0.0, "kind": "none", "z": z}
    if not there:
        return out
    out["top"], out["mid"], out["low"] = (there[min(len(there) - 1, int(len(there) * q))] for q in (0.97, 0.5, 0.05))
    ways, tilted = defaultdict(int), 0
    for h in hits:
        if sloping(h):
            n = h[1] if h[1].z > 0 else -h[1]
            tilted += 1
            ways[round(math.degrees(math.atan2(n.y, n.x)) / 30) % 12] += 1
    out["slope"] = tilted / len(there)
    if edges:
        out["rim"] = sum(bool(sloping(bvh.ray_cast(Vector((*p, SKY)), DOWN))) for p in edges) / len(edges)
    big = [w for w, n in ways.items() if n > 0.12 * tilted]
    out["kind"] = "steep rim, flat top" if out["rim"] > 0.3 and out["slope"] < 0.45 else "flat" if out["slope"] < 0.15 else "part sloped" if out["slope"] < 0.45 else \
        {1: "one slope", 2: "two slopes", 3: "three slopes", 4: "four slopes"}.get(len(big), "many slopes")
    return out


# ---- the comparison --------------------------------------------------------------------------------

def by_hand():
    """The map objects the generator names one by one."""
    files = [campus.ROOT / "tools" / "make_building_models.py", *sorted((campus.ROOT / "tools" / "closeup").glob("*.py"))]
    return {ref for f in files for ref in re.findall(r"\b(?:way|relation)/\d+", f.read_text(encoding="utf-8"))}


def viewpoints(elements, names):
    """Every 20 m along the ways of these names, inside the map."""
    points = []
    west, south, east, north = campus.walkable()
    for el in elements.values():
        if el.get("tags", {}).get("name") in names and "highway" in el["tags"] and "geometry" in el:
            line = [campus.to_local(p["lon"], p["lat"]) for p in el["geometry"]]
            for a, b in zip(line, line[1:]):
                n = max(1, round(math.dist(a, b) / 5))
                points += [(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n) for i in range(n)]
    kept = []
    for p in points:
        if west < p[0] < east and south < p[1] < north and all(math.dist(p, q) > 20 for q in kept):
            kept.append(p)
    return kept


def seen_from(points, game, rings, height, far):
    marks = [Vector((*p, h)) for ring in rings for p in ring[::max(1, len(ring) // 8)] for h in (height + 0.4, height * 0.75)]
    count = 0
    for p in points:
        eye = Vector((*p, 1.7))
        for m in marks:
            way = m - eye
            if way.length > far:
                continue
            hit = game.ray_cast(eye, way.normalized(), max(0.1, way.length - 1.5))
            if hit[0] is None:
                count += 1
                break
    return count


def tags_of(tags):
    keep = ("height", "min_height", "building:levels", "building:min_level", "roof:shape", "roof:height", "roof:levels", "building:part")
    return "; ".join(f"{k}={tags[k]}" for k in keep if k in tags)


def differences(b):
    """[(what, map says, game shows, metres it is off by, weight)] of one building."""
    tags, g, out, num = b["tags"], b["game"], [], campus.number
    height, levels, shape = num(tags.get("height")), num(tags.get("building:levels")), tags.get("roof:shape")
    tall = height or (levels or 1) * 3.6
    if g["cover"] < 0.35 or b["source"] == "not in the game" and tall > g["mid"] + 5:
        if tags["building"] not in MINOR and tags.get("amenity") not in MINOR_USE and b["area"] >= 40:
            out.append(("missing", tags_of(tags) or "a building, no height", "nothing" if g["cover"] < 0.35 else f"something {g['mid']:.0f} m high", tall, 3.0))
        return out
    if height and not b["parts"]:
        off = min(abs(height - g["top"]), abs(height - g["mid"]))
        if off > max(1.5, 0.12 * height):
            out.append(("height", f"height {height:g} m", f"top {g['top']:.1f} m, most of it {g['mid']:.1f} m", off, 1.0))
    elif levels and not b["parts"]:
        pitched = g["slope"] >= 0.45                        # then the storeys end where the roof begins
        levels += 0 if pitched else num(tags.get("roof:levels")) or 0
        body = g["low"] if pitched else g["mid"]
        if body / levels < 2.4 or body / levels > 5.0 and levels > 1:
            out.append(("storeys", f"{levels:g} storeys{'' if pitched else ', roof included'} (about {levels * 3.6:.0f} m)", f"{body:.1f} m: {body / levels:.1f} m a storey",
                        abs(levels * 3.6 - body), 0.8))
    if shape in STEEP_RIM and g["rim"] < 0.2 and g["slope"] < 0.15:
        out.append(("roof shape", f"roof:shape={shape}", g["kind"], b["span"] / 5, 1.0))
    elif shape in PITCHED - STEEP_RIM and g["slope"] < 0.45:
        out.append(("roof shape", f"roof:shape={shape}", g["kind"], b["span"] / 4, 1.5 if g["kind"] == "flat" else 0.8))
    elif shape == "flat" and g["slope"] > 0.45:
        out.append(("roof shape", "roof:shape=flat", f"{100 * g['slope']:.0f} % of it slopes ({g['kind']})", g["top"] - g["low"], 1.5))
    elif shape == "gabled" and g["kind"] == "four slopes" or shape in ("hipped", "pyramidal") and g["kind"] == "two slopes":
        out.append(("roof shape", f"roof:shape={shape}", g["kind"], b["span"] / 10, 0.7))
    rise = num(tags.get("roof:height"))
    if rise and g["slope"] > 0.45 and abs(rise - (g["top"] - g["low"])) > 1.5:
        out.append(("roof height", f"roof:height={rise:g} m", f"rises {g['top'] - g['low']:.1f} m", abs(rise - (g["top"] - g["low"])), 1.0))

    # parts lie over one another: at every point only the highest one counts. One row for the building
    parts = []
    for p in b["parts"]:
        p["want"] = num(p["tags"].get("height")) or (num(p["tags"].get("building:levels")) or 0) * 3.6
        if p["want"] and p["tags"]["building:part"] not in ("balcony", "roof", "bleachers"):
            parts.append(p)
    wrong = []
    for p in parts:
        above = [q for q in parts if q["want"] > p["want"]]
        z = sorted(z for at, z in zip(p["points"], p["game"]["z"]) if not any(inside(at, q["all rings"]) for q in above))
        share = len(z) / len(p["points"]) * p["area"]
        if len(z) >= 5 and share >= 25 and abs(p["want"] - z[len(z) // 2]) > max(3.0, 0.2 * p["want"]):
            wrong.append((share, p["want"], z[len(z) // 2], p))
        elif p["tags"].get("roof:shape") in PITCHED - STEEP_RIM and p["area"] > 40 and p["game"]["slope"] < 0.15:
            out.append(("part's roof", f"{p['ref']}: roof:shape={p['tags']['roof:shape']}", "flat", math.sqrt(p["area"]) / 4, 0.8))
    if wrong:
        total = sum(w[0] for w in wrong)
        low, high = min(w[1] for w in wrong), max(w[1] for w in wrong)
        big = max(wrong, key=lambda w: w[0] * abs(w[1] - w[2]))
        out.append(("parts", f"{len(wrong)} of {len(b['parts'])} parts ({100 * total / b['area']:.0f} % of the plan) end at {low:.0f}" + (f" to {high:.0f} m" if high - low > 1 else " m")
                    + f"; {big[3]['ref']}: {tags_of(big[3]['tags'])}", f"{big[2]:.0f} m there",
                    sum(w[0] * abs(w[1] - w[2]) for w in wrong) / total, 1.5 * min(1, total / b["area"])))
    return out


def main():
    ask = argparse.ArgumentParser(prog="compare.py")
    ask.add_argument("--blend", type=Path, default=campus.OUT / "campus.blend")
    ask.add_argument("--out", type=Path, default=campus.OUT)
    a, _ = ask.parse_known_args(campus.own_args())
    if not bpy.data.filepath:
        bpy.ops.wm.open_mainfile(filepath=str(a.blend.resolve()))
    for name in (campus.OSM_COLLECTION, campus.GAME_COLLECTION):
        if name not in bpy.data.collections:
            sys.exit(f'No collection "{name}" in this file: run import_osm.py and add_game.py first')
    blosm, game = tree(campus.OSM_COLLECTION), tree(campus.GAME_COLLECTION)
    elements, named = campus.snapshot(), by_hand()
    rows = json.loads(campus.MANIFEST.read_text(encoding="utf-8"))["campuses"][0]["buildings"]
    known = {r["osm"]: r for r in rows}
    west, south, east, north = campus.walkable()
    avenue, river = viewpoints(elements, AVENUE), viewpoints(elements, RIVER)
    print(f"{len(avenue)} viewpoints on the avenue, {len(river)} on the river path")

    buildings, parts = [], []
    for (kind, ref), el in elements.items():
        tags = el.get("tags", {})
        if "building" not in tags and tags.get("building:part", "no") == "no" or tags.get("type") == "building":
            continue
        outer, inner = outline(el)
        if not outer:
            continue
        ring = max(outer, key=area)
        x, y = sum(p[0] for p in ring) / len(ring), sum(p[1] for p in ring) / len(ring)
        if not (west <= x <= east and south <= y <= north):
            continue
        size = sum(map(area, outer)) - sum(map(area, inner))
        points = grid(outer + inner)
        if size < 12 or not points:
            continue
        b = {"ref": f"{kind}/{ref}", "tags": tags, "x": x, "y": y, "rings": outer, "all rings": outer + inner, "area": size, "points": points, "parts": [],
             "span": math.sqrt(size), "game": look(game, points, rim(outer + inner)), "blosm": look(blosm, points)}
        (buildings if "building" in tags else parts).append(b)
    for p in parts:
        middle = p["points"][len(p["points"]) // 2]
        home = min((b for b in buildings if inside(middle, b["rings"])), key=lambda b: b["area"], default=None)
        if home:
            home["parts"].append(p)

    found = []
    for b in buildings:
        b["far"] = min(math.dist(p, q) for ring in b["rings"] for p in ring for q in avenue)
        b["seen"] = None
        row = known.get(b["ref"], {})
        b["source"] = "by hand" if row.get("landmark") or b["ref"] in named else "back row" if row.get("backdrop") else "by rule" if row else "not in the game"
        for what, says, shows, off, weight in differences(b):
            if b["seen"] is None:
                tall = off if what == "missing" else b["game"]["mid"]
                b["seen"], b["river"] = seen_from(avenue, game, b["rings"], tall, 400), seen_from(river, game, b["rings"], tall, 700)
            found.append({"seen": b["seen"], "seen from the river": b["river"], "metres to avenue": round(b["far"]), "building": b["ref"],
                          "address": " ".join(filter(None, (b["tags"].get("addr:housenumber"), b["tags"].get("addr:street")))),
                          "what": what, "map says": says, "game shows": shows, "blosm top": f"{b['blosm']['top']:.1f} m, {b['blosm']['kind']}",
                          "off by (m)": round(off, 1), "source": b["source"], "x": round(b["x"]), "z": round(-b["y"]),
                          "score": round((b["seen"] + b["river"] / 4 + 40 / (40 + b["far"])) * off * weight * min(3, b["span"] / 15), 1)})
    found.sort(key=lambda r: -r["score"])

    # what stands in the game where the map has no building: squares of 3 m, joined into clumps
    cells = {}
    size = 3.0
    for i in range(int((east - west) / size)):
        for j in range(int((north - south) / size)):
            p = Vector((west + (i + 0.5) * size, south + (j + 0.5) * size, SKY))
            hit = game.ray_cast(p, DOWN)
            if hit[0] and hit[0].z > 2.0 and not any(
                    blosm.ray_cast(p + Vector((dx, dy, 0)), DOWN)[0] for dx, dy in ((0, 0), (2, 0), (-2, 0), (0, 2), (0, -2))):
                cells[i, j] = hit[0].z
    extra = []
    while cells:
        todo, clump = [next(iter(cells))], []
        while todo:
            c = todo.pop()
            if c in cells:
                clump.append((*c, cells.pop(c)))
                todo += [(c[0] + dx, c[1] + dy) for dx in (-1, 0, 1) for dy in (-1, 0, 1)]
        if len(clump) * size * size >= 36:
            extra.append((len(clump) * size * size, max(c[2] for c in clump), west + sum(c[0] + .5 for c in clump) / len(clump) * size,
                          south + sum(c[1] + .5 for c in clump) / len(clump) * size))
    extra.sort(reverse=True)

    a.out.mkdir(parents=True, exist_ok=True)
    with open(a.out / "buildings.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["building", "x", "z", "area m2", "metres to avenue", "source", "map tags", "parts", *(f"{m} {k}" for m in ("game", "blosm") for k in ("top", "middle", "low", "sloping share", "kind"))])
        for b in buildings:
            w.writerow([b["ref"], round(b["x"]), round(-b["y"]), round(b["area"]), round(b["far"]), b["source"], tags_of(b["tags"]), len(b["parts"]),
                        *(v for m in ("game", "blosm") for v in (*(round(b[m][k], 1) for k in ("top", "mid", "low")), round(b[m]["slope"], 2), b[m]["kind"]))])
    if found:
        with open(a.out / "differences.csv", "w", newline="", encoding="utf-8") as f:
            w = csv.DictWriter(f, found[0])
            w.writeheader()
            w.writerows(found)
        heads = [k for k in found[0] if k not in ("score",)]
        with open(a.out / "differences.md", "w", encoding="utf-8") as f:
            f.write(f"{campus.CREDIT}\n")
            for title, rows in (("The map says something the game does not show", [r for r in found if r["source"] != "by hand"]),
                                ("Questions only: the game's building was made by hand", [r for r in found if r["source"] == "by hand"])):
                f.write(f"\n## {title}\n\n| {' | '.join(heads)} |\n|{'---|' * len(heads)}\n")
                f.writelines(f"| {' | '.join(str(r[k]).replace('|', '/') for k in heads)} |\n" for r in rows)
            f.write("\n## In the game where the map has no building (m2, top m, x, z)\n\n")
            f.writelines(f"- {s:.0f} m2, {t:.1f} m, {x:.0f}, {-y:.0f}\n" for s, t, x, y in extra)
    count = defaultdict(int)
    for r in found:
        count[r["what"]] += 1
    print(f"{len(buildings)} buildings, {len(parts)} parts; {len(found)} differences {dict(count)}; {len(extra)} places without a mapped building; {a.out}")


main()
