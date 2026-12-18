"""Render an extracted FORMA portrait kit in a fresh Blender process."""
import json
from pathlib import Path
import bpy
import _cycles
from mathutils import Vector

if not bpy.app.background or bpy.data.filepath:
    raise RuntimeError("Run with --background --factory-startup in a new process")

root = Path(__file__).resolve().parent
settings = json.loads((root / "light.json").read_text())
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(root / "Character.glb"))
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.samples = 48
scene.cycles.use_denoising = getattr(_cycles, "with_openimagedenoise", False)
scene.render.resolution_x, scene.render.resolution_y = 1200, 1500
scene.render.resolution_percentage = 100
scene.render.filepath = str(root / "Portrait.png")
scene.view_settings.exposure = settings["exposure"] - .35


def tint(name):
    text = settings[name].lstrip("#")
    return tuple((int(text[i:i+2], 16) / 255) ** 2.2 for i in (0, 2, 4))


scene.world = bpy.data.worlds.new("Studio")
scene.world.color = tint("sky")
for mat in bpy.data.materials:
    if mat.use_nodes and mat.name.startswith("Skin"):
        for node in mat.node_tree.nodes:
            if node.type == 'BSDF_PRINCIPLED':
                node.inputs['Subsurface Weight'].default_value = .14
                node.inputs['Subsurface Scale'].default_value = .003
# Imported GLB bounding boxes can include the full morph target range.
graph = bpy.context.evaluated_depsgraph_get()
bounds = []
for obj in scene.objects:
    if obj.type == "MESH":
        evaluated = obj.evaluated_get(graph)
        world = evaluated.matrix_world
        bounds.extend(world @ v.co for v in evaluated.data.vertices)
h = max(pt.z for pt in bounds) - min(pt.z for pt in bounds)
target = Vector((0, 0, max(pt.z for pt in bounds) - .156*h))


def aim(obj):
    obj.rotation_euler = (target - obj.location).to_track_quat('-Z', 'Y').to_euler()


for color, offset, power, width in [
        ("key", (-.78, -1, .62), 31, .85),
        ("rim", (.55, .46, .31), 33, .47),
        ("sky", (.84, -.63, .25), 23, .94)]:
    bpy.ops.object.light_add(type="AREA", location=target + h*Vector(offset))
    lamp = bpy.context.object
    lamp.data.color = tint(color)
    lamp.data.energy = power*h*h
    lamp.data.size = width*h
    aim(lamp)
lens = settings["lens"]
bpy.ops.object.camera_add(location=target + h*lens/91*Vector((.18, -1, .04)))
cam = scene.camera = bpy.context.object
cam.data.lens = lens
cam.data.dof.use_dof = settings["aperture"] > 0
cam.data.dof.focus_distance = (target - cam.location).length - .045*h
cam.data.dof.aperture_fstop = 14 - .116*settings["aperture"]
aim(cam)
bpy.ops.render.render(write_still=True)
