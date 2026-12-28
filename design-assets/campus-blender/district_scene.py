"""Independent source file for the four new buildings and landscape kit."""

from math import radians, sin, cos
import bpy
from mathutils import Vector
import districts
import planting
import wardrobe
from meshkit import Asset, material, blender


def setup_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    specs = [
        ("Envelope", 0xFFFFFF, 0.76),
        ("Alloy", 0xFFFFFF, 0.36, 0.39),
        ("Facing", 0xFFFFFF, 0.78),
        ("Lobby", 0x617D81, 0.26),
        ("Pane", 0x426373, 0.19),
        ("Return", 0x385769, 0.22),
        ("Lit", 0xFFDA90, 0.6),
    ]
    specs.extend((name, 0xFFFFFF, 0.79) for name in sorted(planting.KINDS | wardrobe.PARTS))
    palette = {k[0]: material(*k) for k in specs}
    districts.generate(palette)
    planting.generate(palette)
    wardrobe.generate(palette)
    site = Asset("参考 · 校园地面")
    site["Envelope"].box((0, -0.075, 0), (160, 0.1, 170), (0.32, 0.37, 0.24))
    site.finish(palette)
    for name, mat in palette.items():
        if name in planting.KINDS | wardrobe.PARTS:
            mat.use_backface_culling = False
        nodes, links = mat.node_tree.nodes, mat.node_tree.links
        surface = nodes["Principled BSDF"]
        if name in ("Pane", "Lobby", "Return"):
            surface.inputs["Alpha"].default_value = 0.48 if name == "Lobby" else 0.76
        elif name == "Lit":
            surface.inputs["Emission Color"].default_value = mat.diffuse_color
            surface.inputs["Emission Strength"].default_value = 2.1
        else:
            attr = nodes.new("ShaderNodeVertexColor")
            attr.layer_name = "Tint"
            attr.location = (-390, 150)
            links.new(attr.outputs["Color"], surface.inputs["Base Color"])
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 12
    scene.render.resolution_x, scene.render.resolution_y = 1600, 960
    scene.world = bpy.data.worlds.new("Sky")
    scene.world.use_nodes = True
    scene.world.node_tree.nodes["Background"].inputs[0].default_value = (0.64, 0.77, 1, 1)
    bpy.ops.object.light_add(type="SUN", location=(0, 0, 37), rotation=(0.54, -0.46, -0.33))
    sun = bpy.context.object.data
    sun.energy, sun.angle, sun.color = 3.54, 0.057, (1, 0.86, 0.69)
    for name, x, y, z, look in [("建筑群总览", -38, 69, 99, (10, 4, -5))] + [
        (n, cx + 34 * sin(a - 0.23), h * 2.6, cz + 34 * cos(a - 0.23), (cx, 1.7 * h, cz))
        for n, (cx, cz, a, w, h, _) in districts.SITES.items()
    ]:
        bpy.ops.object.camera_add(location=blender((x, y, z)))
        cam = bpy.context.object
        cam.name = name
        cam.rotation_euler = (Vector(blender(look)) - cam.location).to_track_quat("-Z", "Y").to_euler()
        cam.data.angle = radians(70 if name != "建筑群总览" else 65)
        if name == "建筑群总览":
            scene.camera = cam
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type == "VIEW_3D":
                pane = area.spaces.active
                pane.region_3d.view_perspective = "CAMERA"
                pane.shading.type = "MATERIAL"
                pane.shading.use_scene_lights = True
                pane.overlay.show_overlays = False
    bpy.ops.object.select_all(action="DESELECT")
