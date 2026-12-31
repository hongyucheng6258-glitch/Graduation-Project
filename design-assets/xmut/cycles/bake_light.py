"""Bake sky irradiance and coloured diffuse interreflection, without a fixed sun."""
import json
import os
import sys
from math import pi, radians
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).parent))
from materials import feed, node, mix, tint

work = Path(os.environ["XMUT_ART"]) / "work"
single = os.getenv("XMUT_TEST_KIT")
dest = work / ("test-light" if single else "light")
info = json.loads((dest / "receivers.json").read_text(encoding="utf8"))
ground = os.getenv("XMUT_PASS") == "ground"
solar = os.getenv("XMUT_SOLAR")
bpy.ops.wm.open_mainfile(filepath=str(work / "campus.blend"))
sc = bpy.context.scene
sc.render.engine = "CYCLES"
sc.world = bpy.data.worlds.new("White sky • normalized irradiance")
sc.world.color = (1, 1, 1)
sc.world.use_nodes = True
background = sc.world.node_tree.nodes["Background"]
background.inputs["Color"].default_value = (1, 1, 1, 1)
background.inputs["Strength"].default_value = 1
if solar:
    # Three anchors of climate.js's art-directed solar arc. Bake reflected
    # sunlight only. A wide source smooths the transition between anchors.
    direction = {"morning": (78, -48, 71), "noon": (0, -48, 85.39), "afternoon": (-78, -48, 71)}[solar]
    background.inputs["Strength"].default_value = 0
    bpy.ops.object.light_add(type="SUN", location=(0, 0, 300))
    sun = bpy.context.object
    sun.rotation_euler = Vector(direction).to_track_quat('Z', 'Y').to_euler()
    sun.data.angle = radians(14)
    sun.data.energy = 2 * pi
sc.cycles.max_bounces = 3
sc.cycles.diffuse_bounces = 3
sc.cycles.glossy_bounces = 0
sc.cycles.use_adaptive_sampling = False
sc.cycles.use_denoising = ground
sc.cycles.samples = int(os.getenv("XMUT_LIGHT_SPP", 128 if solar else 80 if ground else 192))
sc.cycles.seed = 1981
prefs = bpy.context.preferences.addons["cycles"].preferences
backend = os.getenv("XMUT_DEVICE", "OPTIX")
sc.cycles.device = "CPU"
if backend != "CPU":
    prefs.compute_device_type = backend
    for device in prefs.get_devices_for_type(backend):
        device.use = device.type == backend
        if device.use:
            print("Device", device.name, backend, flush=True)
            sc.cycles.device = "GPU"
sc.view_settings.view_transform = "Raw"
sc.view_settings.look = "None"
sc.view_settings.exposure = 0
sc.view_settings.gamma = 1
sc.render.dither_intensity = 0
sc.render.image_settings.file_format = "PNG"
sc.render.image_settings.color_mode = "RGB"
sc.render.image_settings.color_depth = "8"


def diffuse(name, receive=False, constant=None):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    tree = mat.node_tree
    color = constant or tint(tree)
    if receive:
        # White only for the first hit. Reflected light still sees tinted
        # paving, turf, leaves and masonry, without painting their albedo twice.
        camera = node(tree, "LightPath", -680, 40).outputs["Is Camera Ray"]
        color = mix(tree, -350, 130, color, (1, 1, 1, 1), camera)
    bsdf = node(tree, "BsdfDiffuse", 20, 140, Color=color, Roughness=0.)
    feed(tree.nodes["Material Output"].inputs["Surface"], bsdf.outputs[0])
    return mat


bounce = diffuse("Diffuse bounce")
receiver = diffuse("Walkable surfaces", True)
neutral = diffuse("Stone details", constant=(.32, .28, .24, 1))
# Keep the surveyed canopy. The three extra trees framing the offline gate
# camera, paint stripes and close-up litter do not exist in the web scene.
extra = {(-15.1, -463.4), (-17.6, -471.4), (5.35, -465.)}
surfaces = ("SM_Ground_", "SM_Roads_", "SM_Promenade_", "SM_Sports_", "SM_Lake_", "主路 · 侧道")
changed = set()
replaced = 0
for ob in list(sc.objects):
    if solar and ob == sun:
        continue
    key = ob.name.split(".")[0]
    if ob.type != "MESH" or ob.name.startswith(("风落香樟", "道路与操场", "门前广场", "湖床")):
        ob.hide_render = True
        continue
    if tuple(round(v, 1) for v in ob.location[:2]) in extra:
        ob.hide_render = True
        continue
    if not ground and key in info["entries"]:
        ob.hide_render = True
        replaced += 1
        continue
    camera = ground and ob.name.startswith(surfaces)
    ob.visible_camera = camera or not ground
    mesh = ob.data
    if mesh.name in changed:
        continue
    changed.add(mesh.name)
    mesh.materials.clear()
    mesh.materials.append(receiver if camera else bounce if "Tint" in mesh.color_attributes else neutral)
expected = sum(len(part["sites"]) for part in info["entries"].values())
if not ground and replaced != expected:
    raise ValueError(f"Expected {expected} receivers, replaced {replaced}")
label = ("terrain" if ground else "facades") + ("-" + solar if solar else "")
print("Pass", label, "samples", sc.cycles.samples, "replaced", replaced, flush=True)


def bake_facades():
    n, m = info["vertices"], info["triangles"]
    file = dest / "receivers.bin"
    data = np.fromfile(file, dtype="<f4", count=n * 8).reshape(n, 8)
    faces = np.fromfile(file, dtype="<i4", offset=n * 32)
    assert faces.size == 3 * m and faces.max() < n and np.isfinite(data).all()
    mesh = bpy.data.meshes.new("Web architecture")
    mesh.vertices.add(n)
    mesh.vertices.foreach_set("co", data[:, :3].copy().ravel())
    mesh.loops.add(m * 3)
    mesh.loops.foreach_set("vertex_index", faces)
    mesh.polygons.add(m)
    mesh.polygons.foreach_set("loop_start", np.arange(0, m * 3, 3, dtype=np.int32))
    mesh.update(calc_edges=True)
    uv = mesh.uv_layers.new(name="Lightmap")
    uv.uv.foreach_set("vector", data[faces, 6:].ravel())
    layer = mesh.color_attributes.new("Tint", "FLOAT_COLOR", "POINT")
    rgba = np.ones((n, 4), dtype=np.float32)
    rgba[:, :3] = data[:, 3:6]
    layer.data.foreach_set("color", rgba.ravel())
    mesh.update()
    mat = diffuse("Wall irradiance")
    mesh.materials.append(mat)
    size = info["size"]
    image = bpy.data.images.new("Facades", width=size, height=size, alpha=False)
    image.colorspace_settings.name = "Non-Color"
    image.generated_color = (0, 0, 0, 1) if solar else (.55, .55, .55, 1)
    tex = node(mat.node_tree, "TexImage", 0, -300)
    tex.image = image
    mat.node_tree.nodes.active = tex
    bpy.ops.object.select_all(action="DESELECT")
    ob = bpy.data.objects.new("Web receivers", mesh)
    sc.collection.objects.link(ob)
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)
    print("Baking", size, "px", m, "triangles", flush=True)
    passes = {"INDIRECT"} if solar else {"DIRECT", "INDIRECT"}
    result = bpy.ops.object.bake(type="DIFFUSE", pass_filter=passes,
                                use_selected_to_active=False, target="IMAGE_TEXTURES",
                                margin=1, margin_type="EXTEND", use_clear=False)
    if "FINISHED" not in result:
        raise RuntimeError("Diffuse lighting bake failed")
    image.filepath_raw = str(dest / (label + ".png"))
    image.file_format = "PNG"
    image.save()


def bake_ground():
    # Orthographic projection onto the actual terrain, paving and elevated
    # walkways. North (-Z on the web) is the first row of the image.
    bpy.ops.object.camera_add(location=(128, 128, 240))
    sc.camera = bpy.context.object
    sc.camera.data.type = "ORTHO"
    sc.camera.data.ortho_scale = 1280
    sc.camera.data.clip_end = 500
    sc.cycles.denoiser = "OPENIMAGEDENOISE"
    sc.cycles.denoising_use_gpu = False
    sc.cycles.denoising_input_passes = "RGB_ALBEDO_NORMAL"
    if solar:
        sc.cycles.use_denoising = False
        sc.view_layers[0].use_pass_diffuse_indirect = True
        tree = bpy.data.node_groups.new("Indirect diffuse only", "CompositorNodeTree")
        sc.compositing_node_group = tree
        tree.interface.new_socket(name="Image", in_out="OUTPUT", socket_type="NodeSocketColor")
        inputs = tree.nodes.new("CompositorNodeRLayers")
        denoise = tree.nodes.new("CompositorNodeDenoise")
        output = tree.nodes.new("NodeGroupOutput")
        indirect = next(s for s in inputs.outputs if s.name in {"DiffInd", "Diffuse Indirect"})
        tree.links.new(indirect, denoise.inputs["Image"])
        tree.links.new(denoise.outputs["Image"], output.inputs["Image"])
    sc.render.resolution_x = sc.render.resolution_y = 512 if single else 1536 if solar else 3072
    sc.render.resolution_percentage = 100
    sc.render.filepath = str(dest / (label + ".png"))
    bpy.ops.render.render(write_still=True)


if ground:
    bake_ground()
else:
    bake_facades()
print("FINISHED", dest, flush=True)
