"""Blender entry point. Use build.py from an ordinary Python interpreter."""

import json
import os
import struct
import sys
from pathlib import Path
from math import sin, cos, radians

import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.dont_write_bytecode = True
from meshkit import Asset, material, blender
from grove import plane_tree, plaza
from library import library
from props import belongings

PUBLIC = HERE.parents[1] / "web/frontend/student/public"
SOURCE = HERE / "梧桐广场.blend"
ASSETS = {
    "wutong": {"Platanus", "Crown"},
    "tree-court": {"Teak", "SeatBase", "Inlay"},
    "library-hall": {
        "Limestone",
        "Mullion",
        "HoneyOak",
        "Joinery",
        "Luminaire",
        "Reading",
        "LobbyGlass",
        "UpperGlass",
    },
    "study-kit": {"Canvas", "Harness", "Volume", "Frames"},
}


def packed_atlas(directory):
    data = (PUBLIC / "models/campus/plane-tree-0.glb").read_bytes()
    size = struct.unpack_from("<I", data, 12)[0]
    gltf = json.loads(data[20 : 20 + size])
    paths = {"Reading": PUBLIC / "images/campus3d/library.webp"}
    for item in gltf["images"]:
        key = {"plane_bark_color": "Platanus", "plane_leaves_color": "Crown"}.get(item["name"])
        if not key:
            continue
        view = gltf["bufferViews"][item["bufferView"]]
        start = 28 + size + view.get("byteOffset", 0)
        paths[key] = directory / (key + ".webp")
        paths[key].write_bytes(data[start : start + view["byteLength"]])
    return paths


def preview(palette, folder):
    # Pack preview textures into the .blend only. The web client reuses existing GPU textures.
    maps = packed_atlas(folder)
    for name, mat in palette.items():
        nodes, links = mat.node_tree.nodes, mat.node_tree.links
        surface = nodes["Principled BSDF"]
        if name == "Volume":
            mat.use_backface_culling = False
        if name in ("UpperGlass", "LobbyGlass", "Skylight"):
            surface.inputs["Alpha"].default_value = 0.42 if name == "LobbyGlass" else 0.63
            continue
        if name == "Luminaire":
            surface.inputs["Emission Color"].default_value = mat.diffuse_color
            surface.inputs["Emission Strength"].default_value = 4.0
        tint = nodes.new("ShaderNodeVertexColor")
        tint.layer_name = "Tint"
        tint.location = (-680, 250)
        mul = nodes.new("ShaderNodeMixRGB")
        mul.blend_type = "MULTIPLY"
        mul.inputs[0].default_value = 1
        mul.inputs[2].default_value = mat.diffuse_color
        mul.location = (-390, 230)
        links.new(tint.outputs["Color"], mul.inputs[1])
        if name in maps:
            tex = nodes.new("ShaderNodeTexImage")
            tex.location = (-710, -10)
            tex.image = bpy.data.images.load(str(maps[name]))
            tex.image.pack()
            links.new(tex.outputs["Color"], mul.inputs[2])
            if name == "Crown":
                mat.use_backface_culling = False
                links.new(tex.outputs["Alpha"], surface.inputs["Alpha"])
                links.new(mul.outputs[0], surface.inputs["Emission Color"])
                surface.inputs["Emission Strength"].default_value = 0.53
        links.new(mul.outputs[0], surface.inputs["Base Color"])
    # Context meshes are Blender guides only. The game owns the collision surfaces and doors.
    site = Asset("参考 · 场地")
    site["Limestone"].box((0, -0.034, 0), (96, 0.18, 85), 0.64)
    site["SeatBase"].tube([(0, 0.04, 0), (0, 0.47, 0)], 3.78, 0.67, 80)
    site.finish(palette)
    context = Asset("参考 · 馆体及台阶", (34, 0, -5), -1.02)
    context["Limestone"].box((0, 8.15, -0.8), (42, 16.3, 13.2))
    context["Limestone"].box((0, 17.05, -2), (19.32, 1.35, 6))
    for i in range(7):
        d = 11.82 - i * 0.365
        h = 0.19 + i * 0.14
        context["Limestone"].box((0, h / 2, (d + 7.72) / 2), (17, h, d - 7.72), 0.84)
    context.finish(palette)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 12
    scene.cycles.transparent_max_bounces = 32
    scene.render.resolution_x, scene.render.resolution_y = 1600, 960
    scene.world = bpy.data.worlds.new("Sky")
    scene.world.use_nodes = True
    scene.world.node_tree.nodes["Background"].inputs[0].default_value = (0.53, 0.73, 1, 1)
    scene.world.node_tree.nodes["Background"].inputs[1].default_value = 0.6
    bpy.ops.object.light_add(type="SUN", location=(0, 0, 27), rotation=(0.57, -0.63, -0.36))
    sun = bpy.context.object.data
    sun.energy, sun.angle, sun.color = 4.0, 0.045, (1, 0.84, 0.63)
    bpy.ops.object.camera_add(location=blender((0.35, 1.65, 16)))
    scene.camera = cam = bpy.context.object
    cam.rotation_euler = Vector(blender((sin(0.46), 0.115, -cos(0.46)))).to_track_quat("-Z", "Y").to_euler()
    cam.data.sensor_fit = "VERTICAL"
    cam.data.angle = radians(56)
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type == "VIEW_3D":
                area.spaces.active.region_3d.view_perspective = "CAMERA"
                area.spaces.active.shading.type = "MATERIAL"
                area.spaces.active.shading.use_scene_lights = True
                area.spaces.active.overlay.show_overlays = False
    bpy.ops.object.select_all(action="DESELECT")


def generate(folder):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    palette = {
        v[0]: material(*v)
        for v in [
            ("Canvas", 0xFFFFFF, 0.93),
            ("Harness", 0xFFFFFF, 0.55),
            ("Frames", 0xFFFFFF, 0.3, 0.4),
            ("Volume", 0xFFFFFF),
            ("Platanus", 0xFFFFFF),
            ("Crown", 0xFFFFFF),
            ("Teak", 0xFFFFFF, 0.64),
            ("SeatBase", 0x47372A, 0.54, 0.28),
            ("Inlay", 0x79746B),
            ("Limestone", 0xF9EDDA),
            ("Mullion", 0x333539, 0.35, 0.46),
            ("HoneyOak", 0xE0A45C, 0.42),
            ("Bronze", 0xC69358, 0.39, 0.6),
            ("Luminaire", 0xFFDEB1),
            ("Joinery", 0xFFFFFF),
            ("LobbyGlass", 0x789DA2, 0.17),
            ("UpperGlass", 0x527481, 0.19),
            ("Skylight", 0x426072, 0.25, 0.33),
            ("Reading", 0xFFE6C4),
        ]
    }
    plane_tree(palette)
    plaza(palette)
    library(palette)
    belongings(palette)
    preview(palette, folder)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(SOURCE))


def export(folder):
    # Strip Blender-only preview nodes in memory. Never save this state to the artist file.
    for mat in bpy.data.materials:
        if mat.use_nodes:
            bsdf = mat.node_tree.nodes.get("Principled BSDF")
            if bsdf:
                mat.roughness = bsdf.inputs["Roughness"].default_value
                mat.metallic = bsdf.inputs["Metallic"].default_value
            mat.use_nodes = False
    for name, expected in ASSETS.items():
        materials = set()
        bpy.ops.object.select_all(action="DESELECT")
        for obj in bpy.data.collections[name].all_objects:
            if obj.type == "ARMATURE":
                obj.location = (0, 0, 0)
                obj.select_set(True)
            if obj.type == "MESH":
                if name.startswith("tree-") or borders_mode:
                    obj.location = (0, 0, 0)
                obj.select_set(True)
                if not obj.select_get():
                    raise RuntimeError("Unhide and enable selection for " + obj.name)
                if not obj.data.color_attributes.active_color or not obj.data.uv_layers.active:
                    raise RuntimeError("Missing vertex colour or UV map on " + obj.name)
                materials.update(mat.name for mat in obj.data.materials if mat)
        if expected - materials:
            raise RuntimeError(f"Missing materials in {name}: {sorted(expected - materials)}")
        options = dict(
            filepath=str(folder / (name + ".glb")),
            use_selection=True,
            export_animations=False,
            export_format="GLB",
            export_image_format="NONE",
            export_vertex_color="ACTIVE",
            export_texcoords=True,
            export_yup=True,
        )
        if cast_mode:
            options.update(
                export_extras=True, export_morph=True, export_morph_normal=False, export_apply=False
            )
        result = bpy.ops.export_scene.gltf(**options)
        if cast_mode:
            # Mid-distance version keeps clothing, skinning and UVs, but no facial animation buffers.
            for obj in bpy.context.selected_objects:
                if obj.type == "MESH":
                    obj.shape_key_clear()
            options.update(filepath=str(folder / (name + "-mid.glb")), export_morph=False)
            if "FINISHED" not in bpy.ops.export_scene.gltf(**options):
                raise RuntimeError("Mid export failed for " + name)
        if "FINISHED" not in result:
            raise RuntimeError("Could not export " + name)


mode, out, *project = sys.argv[sys.argv.index("--") + 1 :]
borders_mode = project == ["borders"]
atelier_mode = project == ["atelier"]
cast_mode = project == ["cast"] or atelier_mode
if borders_mode:
    import borders

    SOURCE = HERE / "林下花境.blend"
    ASSETS = borders.PACKS
elif atelier_mode:
    import atelier

    SOURCE = Path(os.environ.get("CAMPUS_STUDIO_BLEND", HERE / "光影与服饰.blend"))
    ASSETS = atelier.PACKS
elif cast_mode:
    import cast_studio

    SOURCE = HERE / "校园人物与动作.blend"
    ASSETS = cast_studio.ASSETS
habitat_mode = project == ["habitat"]
if habitat_mode:
    import habitat

    SOURCE = HERE / "人物与林荫.blend"
    ASSETS = habitat.ASSETS
district_mode = project == ["districts"]
if district_mode:
    import district_scene
    from districts import SITES, REQUIRED

    SOURCE = HERE / "校园建筑群.blend"
    ASSETS = {"campus-" + name: REQUIRED for name in SITES}
    ASSETS["campus-garden"] = district_scene.planting.KINDS
    ASSETS["campus-style"] = district_scene.wardrobe.PARTS
if mode == "generate":
    if borders_mode or district_mode or habitat_mode or cast_mode:
        if borders_mode:
            borders.setup()
        elif atelier_mode:
            atelier.setup(PUBLIC)
        elif cast_mode:
            cast_studio.setup(PUBLIC)
        elif habitat_mode:
            habitat.setup(PUBLIC, Path(out))
        else:
            district_scene.setup_scene()
        bpy.context.preferences.filepaths.save_version = 0
        bpy.ops.wm.save_as_mainfile(filepath=str(SOURCE), compress=atelier_mode or borders_mode)
    else:
        generate(Path(out))
else:
    bpy.ops.wm.open_mainfile(filepath=str(SOURCE))
if atelier_mode:
    atelier.prepare(out)
elif cast_mode:
    cast_studio.rest_pose()
export(Path(out))
