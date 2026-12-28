"""Garden understorey, in metres. Ground-level pivot for each instanced clump."""

from math import sin, cos, sqrt, tau
from random import Random
import bpy
from meshkit import V, Batch, material, rgb, blender

PACKS = {"campus-borders": {"Hydrangea", "FountainGrass", "Woodland"}}
UP = V((0, 1, 0))
GOLDEN = 2.39996323


def radial(a):
    return V((sin(a), 0, cos(a)))


def blade(mesh, start, delta, width, color, arch):
    # The middle vein is slightly sunken between the two folded surfaces.
    side = delta.cross(UP).normalized() * width
    center = start + delta * 0.47 + UP * arch
    tint = V(rgb(color))
    a = mesh.vertex(start, (0.5, 0), tint * 0.38)
    b = mesh.vertex(center, (0.5, 0.47), tint * 0.83)
    c = mesh.vertex(start + delta, (0.5, 1), tint)
    for sign in (-1, 1):
        d = mesh.vertex(
            center + side * sign + UP * width * 0.38, (0.5 + 0.5 * sign, 0.47), tint * (0.84 + sign * 0.12)
        )
        mesh.face((a, b, d) if sign == 1 else (a, d, b))
        mesh.face((b, c, d) if sign == 1 else (b, d, c))


def hydrangea(mesh, rng):
    for i in range(3):
        a = i * GOLDEN
        top = radial(a) * (0.14 if i else 0.045) + UP * (0.71 - i * 0.087)
        mesh.tube([(0, 0, 0), top * 0.54, top], [0.011, 0.008, 0.004], rgb(0x526127), 4, caps=False)
        for j in range(9):
            v = radial(a + j * GOLDEN)
            blade(
                mesh,
                top * (0.25 + j * 0.07),
                v * (0.25 - 0.009 * j) + UP * rng.uniform(-0.08, 0.075),
                0.061,
                rng.choice([0x43632F, 0x708339, 0x4C7238, 0x648237]),
                0.064,
            )
        # Each floret is a separate four-lobed cup on the hemispherical head.
        for j in range(29):
            h = 1.0 - 1.22 * (j + 0.25) / 29
            out = radial(j * GOLDEN + a) * sqrt(1.0 - h * h) + UP * h
            p = top + out * rng.uniform(0.10, 0.126)
            u = out.orthogonal().normalized()
            v = out.cross(u)
            c = V(rgb(rng.choice([0xE4D798, 0xFFFCDA, 0xD9DD81, 0xF3EFBB]))) * (0.68 + h * 0.28)
            center = mesh.vertex(p, (0.5, 0.5), c * 0.48)
            rim = []
            for k in range(8):
                t = tau * k / 8 + j
                d = (u * cos(t) + v * sin(t)) * (0.017 if k % 2 else 0.042)
                rim.append(
                    mesh.vertex(
                        p + d + out * (0.007 + 0.012 * (1 - k % 2)),
                        (0.5 + 0.5 * cos(t), 0.5 + 0.5 * sin(t)),
                        c,
                    )
                )
            for k in range(8):
                mesh.face((center, rim[k - 1], rim[k]), True)


def grasses(mesh, rng):
    for i in range(36):
        v = radial(i * GOLDEN)
        root = v * rng.uniform(0.016, 0.129)
        height = rng.uniform(0.26, 0.63)
        tip = v * rng.uniform(0.15, 0.37)
        blade(
            mesh,
            root,
            tip + UP * height * 0.69,
            0.014,
            rng.choice([0xBBB054, 0x879536, 0xAAA04B]),
            height * 0.39,
        )
        if i % 6 == 0:
            q = root + UP * (height + 0.26) + tip * 0.56
            mesh.tube(
                [root, q, q + tip * 0.25 + UP * 0.08, q + tip * 0.46 + UP * 0.16],
                [0.003, 0.006, 0.022, 0.002],
                lambda j, k: rgb([0x68582E, 0x958447, 0xEFD291, 0xFFF3CF][j]),
                4,
                caps=False,
            )


def woodland(mesh, rng):
    for i in range(14):
        base = radial(i * GOLDEN) * rng.uniform(0.03, 0.33)
        for j in range(6):
            v = radial(j * GOLDEN + i * 0.19)
            blade(
                mesh,
                base,
                v * rng.uniform(0.098, 0.19) + UP * rng.uniform(0.04, 0.26),
                0.038,
                rng.choice([0x4E722F, 0x587A30, 0x829033, 0x688946]),
                0.04,
            )


def setup():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    c = bpy.data.collections.new("campus-borders")
    scene.collection.children.link(c)
    for i, (name, grow) in enumerate(
        [("Hydrangea", hydrangea), ("Woodland", woodland), ("FountainGrass", grasses)]
    ):
        mat = material(name, 0xFFFFFF, 0.83)
        mat.use_backface_culling = False
        graph = mat.node_tree
        tint = graph.nodes.new("ShaderNodeVertexColor")
        tint.layer_name = "Tint"
        tint.location = (-385, 320)
        graph.links.new(tint.outputs[0], graph.nodes["Principled BSDF"].inputs["Base Color"])
        bed = Batch()
        grow(bed, Random(i + 947))
        obj = bed.make(c, name, mat)
        obj.location = blender(((i - 1) * 0.88, 0, 0))
    scene.world = bpy.data.worlds.new("林下天光")
    scene.world.color = (0.33, 0.42, 0.55)
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 12
    bpy.ops.object.light_add(type="AREA", location=(-2, -2, 3))
    lamp = bpy.context.object
    lamp.data.energy = 270
    lamp.data.size = 2.6
    lamp.rotation_euler = (-lamp.location).to_track_quat("-Z", "Y").to_euler()
    bpy.ops.object.camera_add(location=(0.36, -3.8, 1.58))
    scene.camera = bpy.context.object
    scene.camera.name = "林下花境"
    scene.camera.rotation_euler = (
        (V((0, 0, 0.38)) - scene.camera.location).to_track_quat("-Z", "Y").to_euler()
    )
    scene.camera.data.lens = 46
    bpy.ops.object.select_all(action="DESELECT")
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type == "VIEW_3D":
                pane = area.spaces.active
                pane.region_3d.view_perspective = "CAMERA"
                pane.shading.type = "MATERIAL"
                pane.overlay.show_overlays = False
