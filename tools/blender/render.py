"""Step 4, inside Blender: one picture of the campus, traced on the processor (Cycles).

    blender --background --python-exit-code 1 --python tools/blender/render.py [-- --out FILE.png] [--what game|blosm]
        ["--from=x,y,height"] ["--to=x,y,height"] [--size 1600x900] [--samples 32] [--lens 35] ["--sun=azimuth,height"]

Positions in metres: x east, y north of the origin (in the game's own numbers y is -z). The .blend is not changed.
Credit the picture "© OpenStreetMap contributors" wherever it is shown.
"""
import argparse
import math
import os
import sys
import time
from pathlib import Path

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
import campus  # noqa: E402


def numbers(text):
    return [float(v) for v in text.split(",")]


def main():
    ask = argparse.ArgumentParser(prog="render.py")
    ask.add_argument("--blend", type=Path, default=campus.OUT / "campus.blend")
    ask.add_argument("--out", type=Path, default=campus.OUT / "campus.png")
    ask.add_argument("--what", choices=("game", "blosm"), default="game")
    ask.add_argument("--from", dest="eye", type=numbers, default=numbers("-250,430,190"))
    ask.add_argument("--to", dest="aim", type=numbers, default=numbers("330,-60,0"))
    ask.add_argument("--size", default="1600x900")
    ask.add_argument("--samples", type=int, default=32)
    ask.add_argument("--lens", type=float, default=35)
    ask.add_argument("--sun", type=numbers, default=numbers("292,27"), help="compass direction it stands in, degrees over the horizon")
    a, _ = ask.parse_known_args(campus.own_args())
    if not bpy.data.filepath:
        bpy.ops.wm.open_mainfile(filepath=str(a.blend.resolve()))
    scene = bpy.context.scene

    show = {campus.GAME_COLLECTION: a.what == "game", campus.OSM_COLLECTION: a.what == "blosm", "Game ground": True,
            "OpenStreetMap streets (blosm)": False}
    for name, on in show.items():
        if name in bpy.data.collections:
            bpy.data.collections[name].hide_render = not on

    camera = bpy.data.objects.new("camera", bpy.data.cameras.new("camera"))
    scene.collection.objects.link(camera)
    camera.location = a.eye
    camera.rotation_euler = (Vector(a.aim) - Vector(a.eye)).to_track_quat("-Z", "Y").to_euler()
    camera.data.lens, camera.data.clip_start, camera.data.clip_end = a.lens, 0.5, 20000
    scene.camera = camera

    east, up = math.radians(90 - a.sun[0]), math.radians(a.sun[1])
    toward = Vector((math.cos(east) * math.cos(up), math.sin(east) * math.cos(up), math.sin(up)))
    lamp = bpy.data.lights.new("sun", "SUN")
    lamp.energy, lamp.angle, lamp.color = 4.2, math.radians(1.2), (1.0, 0.89, 0.74)
    sun = bpy.data.objects.new("sun", lamp)
    sun.rotation_euler = (-toward).to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(sun)

    world = scene.world = bpy.data.worlds.new("sky")
    if world.node_tree is None:                 # Blender 4.5; later ones give every sky its nodes
        world.use_nodes = True
    nodes, links = world.node_tree.nodes, world.node_tree.links
    nodes.clear()
    out, back = nodes.new("ShaderNodeOutputWorld"), nodes.new("ShaderNodeBackground")
    ramp, split, at = nodes.new("ShaderNodeValToRGB"), nodes.new("ShaderNodeSeparateXYZ"), nodes.new("ShaderNodeTexCoord")
    ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[0].color = 0.0, (0.74, 0.82, 0.88, 1)
    ramp.color_ramp.elements[1].position, ramp.color_ramp.elements[1].color = 0.4, (0.14, 0.31, 0.62, 1)
    links.new(at.outputs["Generated"], split.inputs[0])
    links.new(split.outputs["Z"], ramp.inputs[0])
    links.new(ramp.outputs["Color"], back.inputs["Color"])
    links.new(back.outputs[0], out.inputs["Surface"])
    back.inputs["Strength"].default_value = 0.75

    width, height = (int(v) for v in a.size.split("x"))
    scene.render.engine = "CYCLES"
    scene.cycles.device, scene.cycles.samples = "CPU", a.samples
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces, scene.cycles.diffuse_bounces, scene.cycles.glossy_bounces = 5, 2, 2
    scene.render.resolution_x, scene.render.resolution_y, scene.render.resolution_percentage = width, height, 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.use_stamp_note, scene.render.stamp_note_text = True, campus.CREDIT
    scene.render.filepath = str(a.out.resolve())
    a.out.parent.mkdir(parents=True, exist_ok=True)
    began = time.monotonic()
    bpy.ops.render.render(write_still=True)
    print(f"{a.out}: {width}x{height}, {a.samples} samples, {time.monotonic() - began:.0f} s on {os.cpu_count()} cores. Credit: {campus.CREDIT}")


main()
