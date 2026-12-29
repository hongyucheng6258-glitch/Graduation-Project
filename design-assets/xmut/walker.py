"""Tailor the three existing campus rigs in Blender. Never overwrite the original atelier."""

from pathlib import Path
import os
import sys
from math import cos, sin, tau, pi
from tempfile import TemporaryDirectory
from subprocess import run
import bpy
import bmesh
from mathutils import Vector as V

root = Path(__file__).resolve().parents[2]
sys.dont_write_bytecode = True
sys.path.insert(0, str(root / "design-assets/campus-blender"))
from glb_validation import validate_raw_glb

out = Path(os.getenv("WALKER_OUTPUT", root / "web/frontend/student/public/models/walker"))
out.mkdir(exist_ok=True)
bpy.ops.wm.open_mainfile(
    filepath=os.getenv("CAMPUS_STUDIO_BLEND", str(root / "design-assets/campus-blender/光影与服饰.blend"))
)
scene = bpy.context.scene
scene.frame_set(1)
material = bpy.data.materials.new("WalkerGear")
material.use_nodes = True
color = material.node_tree.nodes.new("ShaderNodeVertexColor")
color.layer_name = "Tint"
material.node_tree.links.new(
    color.outputs["Color"], material.node_tree.nodes.get("Principled BSDF").inputs["Base Color"]
)


# Positions are in metres in the runtime Y-up bind frame until the final write.
class Part:
    def __init__(self):
        self.p, self.c, self.f, self.w = [], [], [], []

    def point(self, v, color, w=None):
        self.p.append((v[0], -v[2], v[1]))
        self.c.append(color)
        self.w.append(w)
        return len(self.p) - 1

    def loft(self, rows, n, fun, wrap=True):
        last = None
        for row in rows:
            ring = [self.point(*fun(row, i / n)) for i in range(n if wrap else n + 1)]
            if last:
                for i in range(n):
                    j = (i + 1) % len(ring)
                    self.f.append((last[i], last[j], ring[j], ring[i]))
            last = ring
        return ring

    def tube(self, start, end, r, color, n=9, r2=None):
        a, b = V(start), V(end)
        axis = (b - a).normalized()
        u = axis.orthogonal().normalized()
        v = axis.cross(u)

        def vertex(row, t):
            pos, rad = row
            return pos + rad * (u * cos(t * tau) + v * sin(t * tau)), color

        base = len(self.p)
        ring = self.loft([(a, r), (b, r2 or r)], n, vertex)
        self.f.extend([list(reversed(range(base, base + n))), ring])

    def panel(self, x, y, z, w, h, d, color, corner):
        # Rounded rectangular bezel with mitred edges.
        def point(layer, t):
            k = int(round(24 * t))
            q = k // 6
            a = (q + (k % 6) / 5) * pi / 2
            u = (1 if q in [0, 3] else -1) * (w / 2 - corner)
            v = (1 if q in [0, 1] else -1) * (h / 2 - corner)
            dz, r = layer
            return (x + u + cos(a) * r, y + v + sin(a) * r, z + dz), color

        i = len(self.p)
        ring = self.loft(
            [(-d / 2, corner * 0.85), (-d * 0.33, corner), (d * 0.33, corner), (d / 2, corner * 0.85)],
            24,
            point,
        )
        self.f.extend([list(reversed(range(i, i + 24))), ring])

    def finish(self, name, rig=None):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.p, [], self.f)
        mesh.validate()
        mesh.update()
        colors = mesh.color_attributes.new("Tint", "BYTE_COLOR", "POINT")
        for slot, c in zip(colors.data, self.c):
            slot.color_srgb = (*[(c >> k & 255) / 255 for k in (16, 8, 0)], 1)
        bm = bmesh.new()
        bm.from_mesh(mesh)
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        bm.to_mesh(mesh)
        bm.free()
        mesh.materials.append(material)
        for face in mesh.polygons:
            face.use_smooth = len(face.vertices) <= 4
        obj = bpy.data.objects.new(name, mesh)
        scene.collection.objects.link(obj)
        if rig:
            obj.parent = rig
            groups = {b.name: obj.vertex_groups.new(name=b.name) for b in rig.data.bones}
            for i, weights in enumerate(self.w):
                for bone, weight in weights.items():
                    if weight > 0:
                        groups[bone].add([i], weight, "REPLACE")
            obj.modifiers.new("Windbreaker", "ARMATURE").object = rig
        return obj


def coat(kind, rig):
    def joint(key):
        x, y, z = rig.data.bones[key].head_local
        return V((x, z, -y))

    neck = joint("Neck")
    hip = joint("Hips").y
    top = neck.y
    male = kind == "student"
    body = Part()

    def fabric(h, t):
        # Wide quilt sections, narrow darker seams and a central zip.
        a = t * tau
        width = 0.186 + 0.017 * cos((h - 0.14) * 5)
        if not male:
            width -= 0.009
        r = 0.148 if male else 0.167
        k = max(0, (h - 0.815) / 0.185)
        width = width * (1 - k * k * 0.61)
        r *= 1 - 0.52 * k * k
        y = hip - (0.048 if male else 0.125)
        y += (top - y + 0.026) * h
        pressure = 0.006 * cos(tau * 6 * h + 0.27 * sin(a * 3)) + 0.0025 * sin(8 * a + 7 * h)
        shade = (
            0x233449
            if h < 0.055 or h > 0.935 or t == 0
            else (0x304960 if int(h * 36) % 6 == 3 else 0x40617C)
        )
        pos = ((width + pressure) * sin(a), y, -0.013 + (r + pressure) * cos(a))
        blend = min(1, max(0, (y - hip - 0.085) / 0.211))
        return pos, shade, {"Spine": 1 - blend, "Chest": blend}

    body.loft([i / 36 for i in range(37)], 52, fabric)
    for side in ["_L", "_R"]:
        start, end = [joint(n + side) for n in ("UpperArm", "Hand")]
        axis = (end - start).normalized()
        u = axis.cross(V((0, 0, 1))).normalized()

        def sleeve(t, v):
            center = start.lerp(end, t)
            r = 0.087 - 0.031 * t + 0.0045 * cos(t * tau * 6) + 0.003 * cos(v * 13 + 20 * t)
            if not male:
                r += 0.011
            if t < 0.04:
                r *= max(0.14, 1 - ((t - 0.04) / 0.182) ** 2)
            if t > 0.907:
                r *= 0.79
            pos = center + r * (u * sin(v * tau) + V((0, 0, 1)) * cos(v * tau))
            k = max(0, min(1, (t - 0.41) / 0.245))
            s = max(0, min(1, (t + 0.145) / 0.215))
            return (
                pos,
                0x20374B if t > 0.905 else 0x385871,
                {"UpperArm" + side: s * (1 - k), "LowerArm" + side: k, "Chest": 1 - s},
            )

        body.loft([i / 36 for i in range(-5, 36)], 22, sleeve)

    def collar(t, v):
        a = tau * v
        h = top + 0.018 + 0.061 * sin(t * tau) - 0.026 * cos(a)
        r = 0.107 + 0.034 * cos(t * tau) + 0.004 * sin(a * 6 + 2 * t)
        return (
            (r * sin(a), h, -0.02 + 0.91 * r * cos(a)),
            (0x994022 if t > 0.4 else 0xB85C35),
            {"Chest": 0.86, "Neck": 0.14},
        )

    body.loft([i / 14 for i in range(15)], 42, collar)
    return body.finish("Parka", rig)


def umbrella():
    obj = Part()
    obj.tube((0, -0.078, 0), (0, 0.972, 0), 0.006, 0x696F75)
    obj.tube((0, -0.097, 0), (0, 0.08, 0), 0.015, 0x4D3126, 16)
    obj.tube((0, 0.92, 0), (0, 0.978, 0), 0.017, 0xB09253, 12, 0.009)
    for k in range(10):

        def edge(t, v):
            angle = (k + v) * tau / 10
            d = sin(pi * v)
            r = 0.665 * t * (1 - 0.026 * d * t)
            y = 0.937 - 0.246 * t * t - 0.024 * d * sin(t * pi) - 0.015 * d * t
            return V((r * sin(angle), y, r * cos(angle)))

        def canopy(t, v):
            shade = 0x20716F if k % 2 else 0x216461
            if 0.895 < t < 0.925:
                shade = 0xE7C681
            if t >= 0.99:
                shade = 0x153C40
            return edge(t, v), shade

        obj.loft(
            [0.006, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.88, 0.91, 0.93, 0.98, 1], 8, canopy, False
        )
        for i in range(6):
            obj.tube(edge(i / 6, 0), edge((i + 1) / 6, 0), 0.0036, 0x17393B, 5)
        obj.tube((0, 0.625, 0), edge(0.54, 0), 0.003, 0x71767A, 6)
    return obj.finish("Umbrella")


def accessories():
    phone = Part()
    phone.panel(0, 0, 0, 0.076, 0.152, 0.009, 0x223337, 0.009)
    phone.panel(0, 0, -0.0047, 0.071, 0.146, 0.001, 0x8EC8C9, 0.007)
    for y in [0.038, 0.013, -0.012]:
        phone.panel(0, y, -0.0055, 0.054, 0.012, 0.001, 0xF7F4E8, 0.004)
    for x, y in [(-0.026, 0.062), (-0.01, 0.062), (-0.026, 0.045)]:
        phone.tube((x, y, 0.004), (x, y, 0.007), 0.007, 0x101A20)
    watch = Part()
    watch.tube((0, -0.014, 0), (0, 0.014, 0), 0.0375, 0x342E29, 20)
    watch.tube((0, 0, 0.031), (0, 0, 0.04), 0.021, 0xBBA678, 20)
    watch.tube((0, 0, 0.04), (0, 0, 0.041), 0.018, 0x0A171E, 20)
    watch.panel(0.004, 0.005, 0.042, 0.002, 0.015, 0.001, 0xC3F2ED, 0.0007)
    badge = Part()
    badge.panel(0, 0, 0, 0.082, 0.042, 0.005, 0x976F44, 0.005)
    badge.panel(0, 0, -0.003, 0.074, 0.034, 0.002, 0xD6B97C, 0.004)
    for i in range(3):
        x = (i - 1) * 0.017
        badge.tube((x - 0.011, -0.006, -0.005), (x, 0.007, -0.005), 0.0024, 0x394248, 6)
        badge.tube((x, 0.007, -0.005), (x + 0.011, -0.006, -0.005), 0.0024, 0x394248, 6)
    return [umbrella(), phone.finish("Phone"), watch.finish("Watch"), badge.finish("Patch")]


def export(name, objects):
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objects:
        obj.select_set(True)
    scene.view_layers[0].update()
    tris = 0
    for obj in objects:
        if obj.type != "MESH":
            continue
        obj.data.calc_loop_triangles()
        tris += len(obj.data.loop_triangles)
        assert all(t.area > 1e-13 for t in obj.data.loop_triangles), obj.name
    assert tris < 13000, tris
    with TemporaryDirectory() as folder:
        src = Path(folder) / (name + ".glb")
        bpy.ops.export_scene.gltf(
            filepath=str(src),
            use_selection=True,
            export_animations=False,
            export_vertex_color="ACTIVE",
            export_image_format="NONE",
            export_format="GLB",
            export_yup=True,
        )
        validate_raw_glb(src)
        dest = out / src.name
        run(
            [os.environ.get("GLTFPACK", "gltfpack"), "-i", str(src), "-o", str(dest), "-cc", "-kn", "-noq"],
            check=True,
        )
        print("EXPORT", name, tris, dest.stat().st_size)


def export_hair(kind):
    group = bpy.data.collections.get("groom-" + kind)
    if not group:
        return
    bpy.ops.object.select_all(action="DESELECT")
    # A copy lets the studio keep its editable bone parenting and preview shader.
    pieces = []
    for hair in group.objects:
        hair = hair.copy()
        scene.collection.objects.link(hair)
        hair.parent = None
        hair.matrix_basis.identity()
        hair.matrix_parent_inverse.identity()
        hair.material_slots[0].link = "OBJECT"
        hair.material_slots[0].material = material
        hair.select_set(True)
        pieces.append(hair)
    with TemporaryDirectory() as folder:
        src = Path(folder) / ("groom-" + kind + ".glb")
        bpy.ops.export_scene.gltf(
            filepath=str(src),
            use_selection=True,
            export_animations=False,
            export_vertex_color="ACTIVE",
            export_image_format="NONE",
            export_format="GLB",
            export_yup=True,
            export_extras=True,
        )
        validate_raw_glb(src, looks=True)
        run(
            [
                os.environ.get("GLTFPACK", "gltfpack"),
                "-i",
                str(src),
                "-o",
                str(out / src.name),
                "-cc",
                "-ke",
                "-kn",
                "-kv",
                "-vpf",
                "-vtf",
                "-vp",
                "14",
            ],
            check=True,
        )
    for obj in pieces:
        bpy.data.objects.remove(obj, do_unlink=True)


gear = accessories()
export("gear", gear)
for obj, x in zip(gear, [2.58, 3.42, 3.61, 3.84]):
    obj.location = (x, 0, 1.23)
for kind in ["student", "denim", "cream"]:
    export_hair(kind)
    rig = next(
        o for o in bpy.data.collections["atelier-" + kind + "-0"].all_objects if o.type == "ARMATURE"
    )
    loc = rig.location.copy()
    rig.animation_data_clear()
    for bone in rig.pose.bones:
        bone.matrix_basis.identity()
    rig.location = (0, 0, 0)
    obj = coat(kind, rig)
    export(kind, [obj, rig])
    rig.location = loc
if os.getenv("WALKER_BLEND") or os.getenv("WALKER_CLIPS"):
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    from stride_studio import studio

    studio(Path(os.getenv("WALKER_CLIPS", root / "web/frontend/student/src/features/xmut/strides.json")))

if os.getenv("WALKER_BLEND"):
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=os.environ["WALKER_BLEND"], compress=True)
