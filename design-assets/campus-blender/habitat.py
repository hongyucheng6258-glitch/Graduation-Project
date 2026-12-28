"""Artist-editable scene for the third set of campus models."""

import bpy
from mathutils import Vector
from math import radians
import students
import arboretum
from meshkit import material, blender, rgb

ASSETS = {"people-" + k: {"Portrait"} for k in students.RIGS}

ASSETS.update({"tree-" + k: {"Platanus", "Crown" + k} for k in arboretum.TREES})


def setup(public, folder):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    mat = material("Portrait", 0xFFFFFF, 0.73)
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    bsdf = nodes["Principled BSDF"]
    attr = nodes.new("ShaderNodeVertexColor")
    attr.layer_name = "Tint"
    attr.location = (-840, 300)
    uv = nodes.new("ShaderNodeTexCoord")
    uv.location = (-1240, -170)
    split = nodes.new("ShaderNodeSeparateXYZ")
    split.location = (-1000, -170)
    links.new(uv.outputs["UV"], split.inputs[0])
    dye = nodes.new("ShaderNodeValToRGB")
    dye.location = (-770, -160)
    ramp = dye.color_ramp
    ramp.interpolation = "CONSTANT"
    ramp.elements[0].color = (1, 1, 1, 1)
    for zone, tint in [(2, 0x7C9696), (3, 0x464C60), (4, 0xA36239), (5, 0xFFFFFF)]:
        ramp.elements.new((zone - 0.5) / 8).color = (*rgb(tint), 1)
    links.new(split.outputs["X"], dye.inputs["Fac"])
    mul = nodes.new("ShaderNodeMixRGB")
    mul.blend_type = "MULTIPLY"
    mul.inputs[0].default_value = 1
    mul.location = (-390, 150)
    links.new(attr.outputs["Color"], mul.inputs[1])
    links.new(dye.outputs[0], mul.inputs[2])
    links.new(mul.outputs[0], bsdf.inputs["Base Color"])
    for i, key in enumerate(students.RIGS):
        students.generate(key, public, mat, ((i - 1) * 1.34, 0, 0))

    paths = {}
    import json, struct

    data = (public / "models/campus/plane-tree-0.glb").read_bytes()
    size = struct.unpack_from("<I", data, 12)[0]
    doc = json.loads(data[20 : 20 + size])
    for img in doc["images"]:
        key = img["name"]
        if key not in ("plane_bark_color", "plane_leaves_color"):
            continue
        view = doc["bufferViews"][img["bufferView"]]
        start = 28 + size + view.get("byteOffset", 0)
        paths[key] = folder / (key + ".webp")
        paths[key].write_bytes(data[start : start + view["byteLength"]])
    bark = material("Platanus", 0xFFFFFF)
    for species in arboretum.TREES:
        crown = material("Crown" + species, 0xFFFFFF)
        crown.use_backface_culling = False
        arboretum.tree(species, {"Platanus": bark, "Crown": crown})
        for surface, texture in [
            (bark, paths["plane_bark_color"]),
            (
                crown,
                (
                    paths["plane_leaves_color"]
                    if species == "plane"
                    else public / "models/campus" / (species + ".webp")
                ),
            ),
        ]:
            if surface == bark and species != "plane":
                continue
            nodes, links = surface.node_tree.nodes, surface.node_tree.links
            tex = nodes.new("ShaderNodeTexImage")
            tex.location = (-540, 250)
            tex.image = bpy.data.images.load(str(texture))
            tex.image.pack()
            surf = nodes["Principled BSDF"]
            links.new(tex.outputs["Color"], surf.inputs["Base Color"])
            if surface != bark:
                links.new(tex.outputs["Alpha"], surf.inputs["Alpha"])
                links.new(tex.outputs["Color"], surf.inputs["Emission Color"])
                surf.inputs["Emission Strength"].default_value = 0.47
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 20
    scene.render.resolution_x, scene.render.resolution_y = 1600, 960
    scene.world = bpy.data.worlds.new("Sky")
    scene.world.use_nodes = True
    scene.world.node_tree.nodes["Background"].inputs[0].default_value = (0.69, 0.79, 1, 1)
    bpy.ops.object.light_add(type="SUN", location=(0, 0, 28), rotation=(0.93, -0.61, -0.05))
    sun = bpy.context.object.data
    sun.energy, sun.angle, sun.color = 2.56, 0.16, (1, 0.86, 0.69)
    for name, eye, focus, fov in [
        ("梧桐树冠", (2, 4, 11), (0, 6.8, -10), 69),
        ("林荫树种", (0, 8, 26), (0, 5, -8), 70),
        ("人物全身", (0, 1.42, 3.9), (0, 1.03, 0), 62),
        ("向导近景", (-1.25, 1.56, 0.65), (-1.34, 1.52, 0), 35),
    ]:
        bpy.ops.object.camera_add(location=blender(eye))
        cam = bpy.context.object
        cam.name = name
        cam.rotation_euler = (Vector(blender(focus)) - cam.location).to_track_quat("-Z", "Y").to_euler()
        cam.data.angle = radians(fov)
        if name == "人物全身":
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
