"""Step 2, inside Blender: the game's own campus into the same .blend, in a collection of its own.

    blender --background --python-exit-code 1 --python tools/blender/add_game.py [-- --blend FILE]

Or both steps in one go:

    blender --background --python-exit-code 1 --python tools/blender/import_osm.py --python tools/blender/add_game.py

Brings in public/models/buildings-charles-river.glb (walls, roofs, the painted facade atlas) as one object
and the ground of public/data/ground.json (river, lawns, squares, streets) as one flat object per kind,
with a plain ball on a stick wherever that file has a tree.
Both lie in the frame of the OpenStreetMap collection: x east, y north, z up, metres, zero at the
origin of src/frame.js. Not here: the detail file (frames, sills, doors), the game's real trees, lamps and
people: the game puts those together while it runs. Run it again after `npm run buildings`: it replaces its own.
"""
import argparse
import json
import math
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector
from mathutils.geometry import tessellate_polygon

sys.path.insert(0, str(Path(__file__).resolve().parent))
import campus  # noqa: E402

GROUND_COLLECTION = "Game ground"
# from below to above, the colours of PALETTE in src/ground.js; each kind lies LAYER higher than the last.
# Two shapes of one kind may overlap: then one lies STEP higher (heights()), or the overlap comes out black.
LAYER, STEP, STEPS = 0.05, 0.003, 15
AREAS = [("grass", 0x98bb7d), ("yard", 0x98bb7d), ("wood", 0x8bb07c), ("pitch", 0x8cbc90), ("parking", 0xc6c5c8), ("plaza", 0xddd2bd),
         ("water", 0x7c98a8), ("walk", 0xd6d1c6)]
PATHS, ROADS, BASE = 0xd6d1c6, 0x838489, 0xcdc7b8


def material(name, colour):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    rgb = [((colour >> s) & 255) / 255 for s in (16, 8, 0)]
    m.diffuse_color = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in rgb] + [1]
    shader = next((n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None) if m.node_tree else None
    if shader:
        shader.inputs["Base Color"].default_value = m.diffuse_color
        shader.inputs["Roughness"].default_value = 0.12 if "water" in name else 0.9
        if "water" in name and not shader.inputs["Normal"].is_linked:       # ripples
            nodes, links = m.node_tree.nodes, m.node_tree.links
            noise, bump, at = nodes.new("ShaderNodeTexNoise"), nodes.new("ShaderNodeBump"), nodes.new("ShaderNodeTexCoord")
            noise.inputs["Scale"].default_value, noise.inputs["Detail"].default_value = 0.35, 3
            bump.inputs["Strength"].default_value, bump.inputs["Distance"].default_value = 0.25, 0.4
            links.new(at.outputs["Object"], noise.inputs["Vector"])
            links.new(noise.outputs[0], bump.inputs["Height"])
            links.new(bump.outputs["Normal"], shader.inputs["Normal"])
    return m


def fresh(name):
    """An empty collection of that name; what an earlier run left in it goes."""
    c = bpy.data.collections.get(name)
    if c:
        for ob in list(c.all_objects):
            bpy.data.objects.remove(ob, do_unlink=True)
    else:
        c = bpy.data.collections.new(name)
        bpy.context.scene.collection.children.link(c)
    bpy.data.orphans_purge(do_recursive=True)
    return c


def pairs(flat):
    """[x, z, x, z ...] of the game -> [(east, north) ...]."""
    return [(flat[i], -flat[i + 1]) for i in range(0, len(flat) - 1, 2)]


def ribbon(line, width):
    """The two sides of a strip along a line, mitred at its bends."""
    line = [p for i, p in enumerate(line) if not i or math.dist(p, line[i - 1]) > 0.05]
    if len(line) < 2:
        return []
    normals = [Vector((a[1] - b[1], b[0] - a[0])).normalized() for a, b in zip(line, line[1:])]
    sides = []
    for i, p in enumerate(line):
        a, b = normals[max(i - 1, 0)], normals[min(i, len(normals) - 1)]
        m = a + b
        m = b if m.length < 0.2 else m.normalized()
        out = m * (width / 2 / max(m.dot(b), 0.5))
        sides.append(((p[0] + out.x, p[1] + out.y), (p[0] - out.x, p[1] - out.y)))
    return [(l0, l1, r1, r0) for (l0, r0), (l1, r1) in zip(sides, sides[1:])]


def heights(shapes):
    """A small height for each shape (a list of points) that no other shape has whose box it touches."""
    boxes, taken = [], []
    for points in shapes:
        x, y = [p[0] for p in points], [p[1] for p in points]
        box = min(x), min(y), max(x), max(y)
        near = {t for b, t in zip(boxes, taken) if b[0] < box[2] and box[0] < b[2] and b[1] < box[3] and box[1] < b[3]}
        boxes.append(box)
        taken.append(next((i for i in range(STEPS) if i not in near), len(boxes) % STEPS))
    return [t * STEP for t in taken]


def flat_object(collection, name, colour, z, polygons=(), strips=()):
    """polygons: [[outer ring, holes ...]] in the game's numbers; strips: [[four corners, ...]], one list for each line."""
    verts, faces = [], []

    def add(points, tris, up):
        n = len(verts)
        verts.extend((*p, z + up) for p in points)
        for t in tris:
            a, b, c = (points[i] for i in t[:3])
            left = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0
            faces.append([n + i for i in (t if left else t[::-1])])

    polygons = [[pairs(r) for r in rings] for rings in polygons]
    for rings, up in zip(polygons, heights([rings[0] for rings in polygons])):
        add([p for r in rings for p in r], tessellate_polygon([[Vector((*p, 0)) for p in r] for r in rings]), up)
    strips = [quads for quads in strips if quads]
    for quads, up in zip(strips, heights([[p for q in quads for p in q] for quads in strips])):
        for i, quad in enumerate(quads):
            add(quad, [(0, 1, 2, 3)], up + i % 2 * STEP / 2)
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.materials.append(material(name, colour))
    collection.objects.link(bpy.data.objects.new(name, mesh))


def trees(collection, spots):
    """One small tree, drawn at every corner of a mesh that holds nothing but points."""
    points = bpy.data.meshes.new("ground trees")
    points.from_pydata([(x, y, 0) for x, y in spots], [], [])
    field = bpy.data.objects.new("ground trees", points)
    shape = bmesh.new()
    bmesh.ops.create_cone(shape, segments=5, radius1=0.2, radius2=0.12, depth=3.4, matrix=Matrix.Translation((0, 0, 1.7)))
    trunk = len(shape.faces)
    bmesh.ops.create_icosphere(shape, subdivisions=2, radius=2.5, matrix=Matrix.Translation((0, 0, 5.4)) @ Matrix.Diagonal((1, 1, 1.15, 1)))
    for i, face in enumerate(shape.faces):
        face.material_index = int(i >= trunk)
    mesh = bpy.data.meshes.new("tree")
    shape.to_mesh(mesh)
    shape.free()
    mesh.materials.append(material("tree bark", 0x6b5a4a))
    mesh.materials.append(material("tree leaves", 0x6f9a58))
    tree = bpy.data.objects.new("tree", mesh)
    tree.parent = field
    field.instance_type = "VERTS"
    collection.objects.link(field)
    collection.objects.link(tree)


def ground():
    g = json.loads(campus.GROUND.read_text(encoding="utf-8"))
    c = fresh(GROUND_COLLECTION)
    west, south, east, north = campus.walkable()
    flat_object(c, "ground base", BASE, -LAYER, [[[west, -south, east, -south, east, -north, west, -north]]])
    for i, (kind, colour) in enumerate(AREAS):
        flat_object(c, f"ground {kind}", colour, i * LAYER, g["areas"].get(kind, ()))
    top = len(AREAS) * LAYER
    for name, colour, z, rows in (("ground paths", PATHS, top, [p for p in g["paths"] if p["k"] != "x"]), ("ground roads", ROADS, top + LAYER, g["roads"])):
        flat_object(c, name, colour, z, strips=[ribbon(pairs(r["pts"]), r["w"]) for r in rows])
    trees(c, pairs(g["trees"]))


def buildings():
    c = fresh(campus.GAME_COLLECTION)
    before = set(bpy.data.objects)
    if bpy.ops.import_scene.gltf(filepath=str(campus.GAME_GLB)) != {"FINISHED"}:
        sys.exit(f"Blender could not read {campus.GAME_GLB}")
    new = [ob for ob in bpy.data.objects if ob not in before]
    for ob in new:
        for old in list(ob.users_collection):
            old.objects.unlink(ob)
        c.objects.link(ob)
        ob["file"] = campus.GAME_GLB.name
        ob["credit"] = campus.CREDIT
    return new


def main():
    ask = argparse.ArgumentParser(prog="add_game.py")
    ask.add_argument("--blend", type=Path, default=campus.OUT / "campus.blend")
    a, _ = ask.parse_known_args(campus.own_args())
    if not bpy.data.filepath:
        if not a.blend.exists():
            sys.exit(f"{a.blend} is not there yet: run tools/blender/import_osm.py first")
        bpy.ops.wm.open_mainfile(filepath=str(a.blend.resolve()))
    new = buildings()
    ground()
    for layer in bpy.context.view_layer.layer_collection.children:      # the eye in the list of collections: one campus at a time
        layer.hide_viewport = layer.name.startswith("OpenStreetMap")
    bpy.ops.wm.save_mainfile(compress=True)
    size = Path(bpy.data.filepath).stat().st_size / 1e6
    print(f"Game campus: {len(new)} object(s), {sum(len(o.data.polygons) for o in new if o.type == 'MESH')} triangles; {bpy.data.filepath} ({size:.1f} MB)")


main()
