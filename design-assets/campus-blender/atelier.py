"""Four silhouettes for each campus rig. The articulated limbs keep the original bind pose."""

from math import sin, cos, pi, tau, exp
import bpy
from mathutils.bvhtree import BVHTree
import cast_studio as studio
from cast_face import gauss, clamp, mm
from meshkit import rgb, V, blender
from portraits import tone
from students import RIGS
import textile

LOOKS = 4
PACKS = {"atelier-" + k: {"CampusCast"} for k in RIGS}
SOURCES = [key + "-" + str(i) for key in PACKS for i in range(LOOKS)]


def subdivide(points, normals, weights, indices):
    """Split the low-poly fabric before placing creases, preserving joint weights."""
    p, n, w = list(map(V, points)), list(map(V, normals)), list(weights)
    out, edges = [], {}

    def edge(a, b):
        pair = (min(a, b), max(a, b))
        if pair not in edges:
            edges[pair] = len(p)
            p.append((p[a] + p[b]) * 0.5)
            n.append((n[a] + n[b]).normalized())
            blend = {k: (w[a].get(k, 0) + w[b].get(k, 0)) * 0.5 for k in w[a].keys() | w[b].keys()}
            keep = sorted(blend, key=lambda k: (-blend[k], k))[:4]
            total = sum(blend[k] for k in keep)
            w.append({k: blend[k] / total for k in keep})
        return edges[pair]

    for a, b, c in zip(indices[::3], indices[1::3], indices[2::3]):
        e, f, g = edge(a, b), edge(b, c), edge(c, a)
        out.extend((a, e, g, e, b, f, g, f, c, e, f, g))
    return p, n, w, out


class Tailor(studio.Actor):
    def __init__(self, kind, look):
        super().__init__()
        self.kind = kind
        self.look = look
        self.name = f"atelier-{kind}-{look}"
        self.flex = None
        self.deltas.update(Flex_L={}, Flex_R={})

    def pattern(self, parts):
        for name, p, n, w, idx in parts:
            if name.startswith(("Jacket", "Stripe", "Sweater", "Tee_", "Jeans", "Leggings", "Denim")):
                p, n, w, idx = subdivide(p, n, w, idx)
            self.tee = name == "Tee_White"
            yield name, p, n, w, idx

    def drape(self, p, n, pants, ao):
        # Tension radiates from each shoulder and from the two sides of the waistband.
        # Scale the rest surface with the rest joints, not the bounding box of the hair.
        x, y, z = p
        side = 1 if x >= 0 else -1
        a = abs(x)
        suffix = "_L" if side > 0 else "_R"
        waist = self.centers["Hips"].y
        h = y - waist
        scale = waist / 0.92
        h /= scale
        u = a / scale
        f = z / scale
        phase = self.look * 1.7 + side * 0.49

        def bell(x, w):
            return exp(-((x / w) ** 2))

        def crease(x, w):
            return bell(x, w) - 0.73 * bell(x - w * 1.34, w * 0.78)

        if pants:
            knee = self.centers["LowerLeg_L"].y
            ankle = self.centers["Foot_L"].y + 0.055
            bend = y - knee
            cuff = y - ankle
            folds = crease(bend + 0.032 + side * 0.56 * f, 0.025) + 0.8 * crease(
                bend - 0.05 - 0.45 * f, 0.017
            )
            folds += 0.65 * crease(bend + 0.084 - 0.25 * u, 0.024)
            folds += 0.91 * crease(cuff - 0.033 + 0.25 * f + 0.021 * sin(x * 22), 0.014) + 0.66 * crease(
                cuff - 0.086 - 0.4 * f, 0.021
            )
            folds += 0.79 * crease(h + 0.18 - u * 0.57 - 0.32 * f, 0.024)
            volume = [0.003, 0.009, 0.014, 0.006][self.look] * clamp((-h - 0.05) / 0.34)
            follow = bell(bend, 0.11)
            d = volume + 0.0056 * folds
            ao *= 0.85 + 0.154 * folds - 0.27 * bell(h, 0.128)
            ao *= 0.75 + 0.25 * min(1, a * 21)
            flex = follow * crease(bend + 0.031 - 0.34 * f, 0.028) * 0.009
        else:
            upper = self.centers["UpperArm_L"]
            elbow = self.centers["LowerArm_L"]
            sleeve = clamp((a - upper.x + 0.019) / 0.071)
            across = 0.766 * (a - elbow.x) + 0.643 * (y - elbow.y)
            along = 0.643 * (a - elbow.x) - 0.766 * (y - elbow.y)
            band = 0.012 * sin(19 * x + phase + f * 31)
            folds = 0.96 * crease(h - 0.058 - band + 0.27 * f, 0.026) + 0.72 * crease(
                h - 0.118 + 0.028 * sin(18 * x + phase) - 0.17 * f, 0.02
            )
            folds += 0.72 * crease(h - 0.186 - u * 0.68 + band, 0.026) * clamp(u * 12)
            folds += 0.73 * crease(h - 0.34 + u * 0.76 + 0.34 * f, 0.025) * clamp(u * 9)
            falls = (
                0.62 * sin(x * 77 + h * 7 + sin(f * 17 + phase))
                + 0.34 * cos(x * 126 - h * 19)
                + 0.25 * sin(x * 144 + phase + h * 14)
            )
            folds += falls * bell(h - 0.22, 0.23)
            folds += 0.5 * crease(u - 0.067 - (h - 0.31) * 0.44, 0.012) * bell(h - 0.39, 0.11)
            crease_arm = crease(along - 0.72 * f - 0.13 * across, 0.021) + 0.88 * crease(
                along + 0.062 + 0.43 * f, 0.018
            )
            crease_arm += 0.81 * crease(along - 0.099 + 0.41 * across, 0.016) + 0.57 * crease(
                along + 0.17 - 0.5 * f, 0.02
            )
            folds = folds * (1 - sleeve) + sleeve * (crease_arm + 0.38 * sin(96 * across + 14 * f + phase))
            ease = clamp((0.477 - h) * 13)
            d = ([0.004, 0.01, 0.014, 0.008][self.look] + 0.007 * folds) * ease
            flex = bell(along, 0.107) * sleeve * 0.009 * crease(along + 0.54 * f, 0.019)
            ao *= (
                0.92
                + 0.17 * folds
                - 0.12 * bell(h - 0.477, 0.04)
                - 0.27 * gauss(u - 0.161, h - 0.32, 0.038, 0.107)
            )
            if self.tee:
                # Keep the inner shirt flush beneath the two plackets.
                return p + V((0, 0, 0.003 * ease)), 0.85 + 0.05 * falls
            if self.kind == "denim":
                d *= 0.28 + 0.72 * clamp((u - 0.045) / 0.025)
            if self.kind == "student" and h > 0.17:
                d *= 0.74
        self.flex = ("Flex" + suffix, n * flex) if abs(flex) > 0.00035 else None
        settled = textile.drape((x + 0.04 * self.look) / 0.42, y / 0.48)
        if not pants and self.kind == "denim":
            settled *= clamp((u - 0.049) / 0.028)
        return p + n * (d + settled * 0.0027), max(0.21, ao + 0.067 * settled)

    def vertex(self, p, uv, tint):
        p = V(p)
        if self.anchor.get("Head") == 1 and self.offset.length:
            x, y, z = p * 1000
            if self.section == 6:
                self.hair(p, x, y, z)
            else:
                # Preserve eye and lid alignment by transforming all facial surfaces together.
                p.x *= 1 + (0.02, 0.072, -0.027, 0.093)[self.look] * clamp((50 - y) / 68)
                p.z += 0.001 * [0, 2.9, -2.4, 1.7][self.look] * gauss(x, y - 38, 10, 22)
                if self.section == 1 and z > 35:
                    cheek = gauss(abs(x) - 39, y - 39, 22, 13)
                    forehead = gauss(x, y - 94, 59, 19)
                    pore = sin(x * 2.2 + y * 0.92) * cos(y * 3.4 + x * 0.9)
                    tint = tuple(
                        v * (1 + 0.019 * pore + cheek * c - 0.081 * forehead)
                        for v, c in zip(tint, [0.035, -0.077, -0.062])
                    )
        i = super().vertex(p, uv, tint)
        if self.flex:
            key, d = self.flex
            self.deltas[key][i] = V(blender(d))
            self.flex = None
        return i

    def hair(self, p, x, y, z):
        # Change the part, crown height, bun placement, length and wave envelope.
        k = self.look
        if not k:
            return
        root = clamp((y - 84) / 90)
        p.x += 0.001 * [0, 8, -9, 3][k] * root
        p.z += 0.001 * [0, 5, 8, -3][k] * root
        p.y += 0.001 * [0, 8, 16, -4][k] * root
        if self.kind == "denim":
            f = clamp((84 - y) / 147)
            p.y += 0.001 * [0, 64, -63, 28][k] * f
            p.x += 0.001 * f * (8 * sin(y * 0.066 + z * 0.031) + [0, -7, 11, 4][k] * (1 if x > 0 else -1))
            if k == 2:
                p.z -= 0.02 * f
        elif self.kind == "cream":
            bun = clamp((y - 105) / 48) * clamp((-z - 47) / 38)
            p.y -= 0.001 * [0, 27, 56, -14][k] * bun
            p.z -= 0.001 * [0, 22, 32, 5][k] * bun
            p.x += 0.001 * [0, 21, -14, -4][k] * bun
        else:
            fringe = clamp((z - 62) / 38) * clamp((149 - y) / 45)
            p.y += 0.001 * fringe * [0, 21, 9, 14][k]
            p.x += 0.001 * fringe * [0, 6, -10, 3][k]
            p.z -= 0.001 * fringe * [0, 11, -4, 14][k]

    def fit_head(self):
        self.scale.x *= [1, 0.961, 1.038, 1.045][self.look]
        self.scale.y *= [1, 1.032, 0.983, 1.015][self.look]

    def finish(self):
        # Trace trim on the dressed mesh so hems follow the folds instead of floating.
        c = self.centers
        front = BVHTree.FromPolygons([V((x, z, -y)) for x, y, z in self.verts], self.faces)

        def surface(x, y, back):
            sign = -1 if back else 1
            pos, n, face, _ = front.ray_cast(V((x, y, sign * 0.55)), V((0, 0, -sign)))
            if pos is None:
                return None
            return pos + V((0, 0, sign * 0.0017))

        self.anchor = {"Chest": 1}
        self.section = 0
        neck = c["Neck"].y

        def stitch(xs, color, width=0.0017, back=False):
            path = [surface(x, neck - d, back) for x, d in xs]
            if all(p is not None for p in path):
                self.tube(path, width, rgb(color), 5)

        if self.kind == "denim":
            for s in [-1, 1]:
                stitch(
                    [(s * (0.027 + 0.015 * sin(i * 0.155)), 0.033 + 0.016 * i) for i in range(15)],
                    0x43555A,
                    0.0023,
                )
                stitch(
                    [(s * (0.031 + 0.019 * sin(i * 0.155)), 0.033 + 0.016 * i) for i in range(15)],
                    0xF1CD94,
                    0.00097,
                )
                # Flapped chest pockets with a contrast seam and a metal press stud.
                if self.look != 2:
                    for d in [0, 0.006]:
                        stitch(
                            [
                                (s * (0.063 + 0.009 * i), 0.111 + d + 0.014 * sin(pi * i / 9))
                                for i in range(10)
                            ],
                            0x263B45 if d == 0 else 0xB9AC93,
                            0.0018 if d == 0 else 0.001,
                        )
                    stitch(
                        [
                            (s * x, y)
                            for x, y in [
                                (0.064, 0.123),
                                (0.066, 0.151),
                                (0.068, 0.177),
                                (0.084, 0.188),
                                (0.108, 0.196),
                                (0.129, 0.183),
                                (0.137, 0.153),
                                (0.141, 0.125),
                            ]
                        ],
                        0x435259,
                        0.0015,
                    )
                    p = surface(s * 0.104, neck - 0.135, False)
                    if p:
                        self.tube([p, p + V((0, 0, 0.0045))], 0.006, rgb(0xDEC798), 9)
                stitch(
                    [(s * i * 0.009, 0.089 + 0.02 * sin(pi * i / 19)) for i in range(19)],
                    0x3E5158,
                    0.002,
                    True,
                )
        elif self.kind == "student":
            for s in [-1, 1]:
                stitch([(s * (0.058 + i * 0.011), 0.029 + 0.0033 * i) for i in range(11)], 0x877E6F, 0.0016)
            if self.look != 1:
                # Overlapping placket.
                for i in range(3):
                    p = surface(0, neck - 0.053 - i * 0.029, False)
                    if p:
                        self.tube([p, p + V((0, 0, 0.004))], 0.0044, rgb(0x806858), 9)
                stitch([(0.009, 0.025 + 0.009 * i) for i in range(13)], 0xA49B8A, 0.0013)
            # Zip tape, brass pulls and a stitched patch on the backpack.
            for d in [0.173, 0.18]:
                stitch(
                    [(0.012 * i, d + 0.009 * cos(i * 0.22)) for i in range(-10, 11)],
                    0x252526 if d < 0.18 else 0xB6966B,
                    0.0027,
                    True,
                )
            stitch([(-0.075, 0.184), (-0.078, 0.197), (-0.083, 0.219)], 0xDBB680, 0.004, True)
        else:
            for s in [-1, 1]:
                stitch([(s * (0.061 + 0.0069 * i), 0.004 + i * 0.0097) for i in range(15)], 0x786960, 0.0015)
        self.section = 1


def occlude(obj):
    # Short hemisphere rays bake the contact between bangs, eyelids, collars, seams and cloth.
    mesh = obj.data
    tree = BVHTree.FromPolygons([v.co for v in mesh.vertices], [p.vertices[:] for p in mesh.polygons])
    colors = mesh.color_attributes["Tint"].data
    uv = mesh.uv_layers.active.data
    regions = [0] * len(mesh.vertices)
    for loop in mesh.loops:
        regions[loop.vertex_index] = round(uv[loop.index].uv.x * 8)
    rays = [V((cos(t * 2.4), sin(t * 2.4), 0.36 + 0.24 * (t % 4))).normalized() for t in range(9)]
    for k, v in enumerate(mesh.vertices):
        zone = regions[k]
        if zone not in [1, 2, 3, 4]:
            continue
        n = v.normal
        if n.length < 0.95:
            continue
        a = n.orthogonal().normalized()
        b = n.cross(a)
        length = 0.039 if zone == 1 else 0.083
        start = v.co + n * 0.0011
        shadow = 0
        for ray in rays:
            distance = tree.ray_cast(start, a * ray.x + b * ray.y + n * ray.z, length)[3]
            if distance is not None:
                shadow += 1 - distance / length
        value = 1 - min(0.52, shadow * 0.089)
        r, g, b, _ = colors[k].color
        colors[k].color = (r * value**0.84, g * value, b * value, 1)


def preview_dyes(mat):
    """Preview campus clothing with editable object colours while sharing one material."""
    palette = {
        "denim": (0x457E78, 0x94626D, 0x314453, 0x485675),
        "cream": (0x769172, 0xEEE2CC, 0xC79468, 0x824644),
        "student": (0xE6DECF, 0x40566B, 0xA9AC9D, 0x687766),
    }
    for kind, colors in palette.items():
        for look, color in enumerate(colors):
            items = bpy.data.collections[f"atelier-{kind}-{look}"].all_objects
            mesh = next(o for o in items if o.type == "MESH")
            mesh.color = (*rgb(color), 1)
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    split = next(n for n in nodes if n.bl_idname == "ShaderNodeSeparateXYZ")
    ramp = next(n for n in nodes if n.bl_idname == "ShaderNodeValToRGB")
    mul = next(n for n in nodes if n.bl_idname == "ShaderNodeMixRGB")
    ramp.location = (-980, 125)
    mul.location = (-220, 260)
    cloth = nodes.new("ShaderNodeMath")
    cloth.operation = "COMPARE"
    cloth.location = (-760, 380)
    cloth.inputs[1].default_value = 2 / 8
    cloth.inputs[2].default_value = 0.02
    links.new(split.outputs[0], cloth.inputs[0])
    dyes = nodes.new("ShaderNodeObjectInfo")
    dyes.location = (-760, -155)
    tint = nodes.new("ShaderNodeMixRGB")
    tint.location = (-500, 125)
    links.new(cloth.outputs[0], tint.inputs[0])
    links.new(ramp.outputs[0], tint.inputs[1])
    links.new(dyes.outputs["Color"], tint.inputs[2])
    links.new(tint.outputs[0], mul.inputs[2])


def arrange(public, mat):
    textile.relax()
    textile.preview(mat)
    for i, kind in enumerate(RIGS):
        for look in range(LOOKS):
            rig, obj = studio.make_actor(kind, public, mat, (i - 1) * 1.27, Tailor(kind, look))
            rig.location.y = look * 1.38
            obj["look"] = look
            occlude(obj)
    preview_dyes(mat)


def setup(public):
    studio.setup(public, arrange)
    bpy.ops.object.camera_add(location=(4.3, -7, 4.1))
    cam = bpy.context.object
    cam.name = "服饰与人物总览"
    cam.rotation_euler = (V((0, 1.7, 1.07)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    cam.data.lens = 57
    cam.data.shift_y = -0.069
    bpy.context.scene.camera = cam


def prepare(folder):
    from pathlib import Path

    studio.rest_pose(SOURCES)
    image = bpy.data.images[textile.NAME]
    image.filepath_raw = str(Path(folder) / "relief.png")
    image.file_format = "PNG"
    image.save()
    # Share the bind skeleton within each pack. The editable studio keeps independent poses.
    for name in PACKS:
        group = bpy.data.collections.new(name)
        bpy.context.scene.collection.children.link(group)
        for i in range(LOOKS):
            objects = bpy.data.collections[name + "-" + str(i)].all_objects
            mesh = next(o for o in objects if o.type == "MESH")
            if i == 0:
                rig = mesh.parent
                group.objects.link(rig)
            mesh.parent = rig
            mesh.modifiers["Student rig"].object = rig
            group.objects.link(mesh)
