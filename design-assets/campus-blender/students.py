"""Blender wardrobe and skinned portrait meshes for the three campus rigs."""

from math import cos, sin, tau, exp
import json
import struct
import bpy
from meshkit import Batch, V, blender, rgb
from portraits import face, tone

RIGS = {
    "denim": "woman-in-denim-jacket",
    "cream": "woman-in-oversized-sweater",
    "student": "man-with-backpack",
}


class Suit(Batch):
    def __init__(self):
        super().__init__()
        self.weights = []
        self.section = 0
        self.offset = V()
        self.stretch = V((1, 1, 1))
        self.anchor = {"Head": 1.0}

    def vertex(self, p, uv, tint):
        self.weights.append(self.anchor)
        # UV channels carry the fabric selector and eye closure distance.
        return super().vertex(
            self.offset + V(p) * self.stretch,
            (self.section / 8, uv[1] * 50 if self.section == 5 else 0),
            tint,
        )


def source(path):
    """Read the local CC BY assets' rest-pose clothing, skin influences and joint centres."""
    raw = path.read_bytes()
    size = struct.unpack_from("<I", raw, 12)[0]
    doc = json.loads(raw[20 : 20 + size])

    def read(key):
        a = doc["accessors"][key]
        b = doc["bufferViews"][a["bufferView"]]
        cursor = 28 + size + b.get("byteOffset", 0) + a.get("byteOffset", 0)
        fmt = struct.Struct(
            "<"
            + {"SCALAR": "1", "VEC3": "3", "VEC4": "4"}[a["type"]]
            + {5126: "f", 5121: "B", 5123: "H", 5125: "I"}[a["componentType"]]
        )
        return [fmt.unpack_from(raw, cursor + i * b.get("byteStride", fmt.size)) for i in range(a["count"])]

    nodes = doc["nodes"]
    names = [nodes[i]["name"] for i in doc["skins"][0]["joints"]]
    parents = {}
    centers = {}

    def visit(i, parent, offset):
        node = nodes[i]
        name = node["name"]
        centers[name] = offset + V(node["translation"])
        parents[name] = parent
        for j in node.get("children", []):
            visit(j, name, centers[name])

    visit(0, None, V())

    def parts():
        for p in doc["meshes"][0]["primitives"]:
            a = p["attributes"]
            key = doc["materials"][p["material"]]["name"]
            if key.startswith(("Face", "Hair")):
                continue
            joints = read(a["JOINTS_0"])
            weights = [
                {names[k]: w for k, w in zip(js, ws) if w > 0}
                for js, ws in zip(joints, read(a["WEIGHTS_0"]))
            ]
            yield key, read(a["POSITION"]), read(a["NORMAL"]), weights, [v[0] for v in read(p["indices"])]

    return centers, parents, parts()


def clothes(m, centers, parts, kind):
    skin = rgb(0xDDA384 if kind == "student" else 0xF1C1A0 if kind == "cream" else 0xE6AF91)
    for name, points, normals, weights, indices in parts:
        fabric = name.startswith(("Jacket", "Stripe", "Sweater"))
        pants = name.startswith(("Denim", "Jeans", "Leggings"))
        bag = name.startswith("Backpack")
        skin_part = name.startswith("Skin")
        m.section = 1 if skin_part else 2 if fabric else 3 if pants else 4 if bag else 0
        palette = {
            "Tee_White": 0xF5EBDB,
            "Strap_Black": 0x322E30,
            "Sole_Black": 0x353435,
            "Sole_White": 0xEADFCB,
            "Sole_Coral": 0xB99A76,
            "Sneaker_White": 0xDCD7CD,
            "Sneaker_Grey": 0xA2A39B,
        }
        tint = skin if skin_part else rgb(palette.get(name, 0xFFFFFF))
        remap = {}
        for i, ((x, y, z), n, weight) in enumerate(zip(points, normals, weights)):
            pt = V((x, y, z))
            ax = abs(x)
            if skin_part:
                if y > centers["Head"].y - 0.032:
                    continue
                if ax > 0.37:
                    wrist = centers["Hand_L"]
                    if (ax - wrist.x) * 0.643 - (y - wrist.y) * 0.766 > 0.007:
                        continue
            ao = 0.89 + 0.105 * n[1]
            if (fabric or pants or name == "Tee_White") and hasattr(m, "drape"):
                pt, ao = m.drape(pt, V(n), pants, ao)
            elif fabric or pants:
                waist = centers["Hips"].y
                cuff = exp(-(((y - waist - 0.065) / 0.116) ** 2))
                knee = exp(-(((y - 0.465) / 0.115) ** 2))
                ankle = exp(-(((y - 0.21) / 0.097) ** 2))
                elbow = exp(-(((ax - 0.34) / 0.079) ** 2))
                fold = sin(y * 109 + sin(x * 26 + z * 13) * 1.86 + ax * 20) + 0.37 * sin(y * 158 + z * 42)
                strength = (cuff + 0.64 * elbow) if fabric else (0.62 * ankle + 0.59 * knee)
                pt += V(n) * (0.0038 * strength * fold + 0.0019 * sin(x * 115 + y * 12 + z * 15))
                ao *= 0.91 + strength * fold * 0.106 + 0.065 * sin(x * 66 + y * 11 + z * 22)
                if pants:
                    ao *= 1 - 0.42 * exp(-(((y - waist) / 0.145) ** 2))
                    ao *= 0.75 + 0.25 * min(1, ax * 21)
                else:
                    ao *= 1 - 0.28 * exp(-(((ax - 0.155) / 0.037) ** 2) - ((y - waist - 0.319) / 0.09) ** 2)
            if bag:
                ao *= 0.86 + 0.093 * sin(21 * x + 14 * y)
            m.anchor = weight
            remap[i] = m.vertex(pt, (0, 0), tone(tint, ao))
        for i in range(0, len(indices), 3):
            tri = indices[i : i + 3]
            if all(k in remap for k in tri):
                m.face([remap[k] for k in tri], True)
    # Skin transitions behind the jaw. Keep the bottom of the neck attached to the collar.
    m.section = 1
    m.anchor = {"Neck": 1}
    p = centers["Neck"]
    m.tube(
        [p, p + V((0, 0.061, 0.009)), centers["Head"] + V((0, 0.022, 0.016))],
        [0.048, 0.042, 0.044],
        tone(skin, 0.81),
        13,
    )
    for side in [-1, 1]:
        suffix = "_L" if side == 1 else "_R"
        hand = "Hand" + suffix
        m.anchor = {hand: 1}
        # A tapered palm, four independently curved fingers and a folded thumb.
        along = V((side * 0.643, -0.766, 0))
        inward = V((-side * 0.766, -0.643, 0))
        forward = V((0, 0, 1))

        def pt(t, u, v):
            return centers[hand] + along * t + inward * u + forward * v

        m.profile(
            [
                [pt(t, side * r * sin(i * tau / 12), w * cos(i * tau / 12)) for i in range(12)]
                for t, r, w in [
                    (-0.036, 0.028, 0.031),
                    (-0.005, 0.025, 0.032),
                    (0.021, 0.021, 0.037),
                    (0.048, 0.019, 0.039),
                    (0.063, 0.016, 0.037),
                    (0.077, 0.010, 0.032),
                ]
            ],
            skin,
            smooth=True,
        )
        for i in range(4):
            z = (1.5 - i) * 0.0187
            extent = [0.073, 0.081, 0.076, 0.061][i]
            path = [
                pt(0.059 + t * extent, 0.004 + 0.026 * t**2, z * (1 + 0.03 * t))
                for t in [0, 0.38, 0.71, 0.95, 1]
            ]
            m.tube(path, [0.0125, 0.0094, 0.0084, 0.0071, 0.003], skin, 6)
        m.tube(
            [
                pt(0.008, 0.002, 0.022),
                pt(0.031, 0.017, 0.044),
                pt(0.065, 0.031, 0.046),
                pt(0.083, 0.038, 0.042),
            ],
            [0.018, 0.014, 0.011, 0.006],
            skin,
            7,
        )
        m.section = 0
        foot = "Foot" + suffix
        m.anchor = {foot: 1}
        if getattr(m, "fitted_trim", False):
            m.section = 1
            continue
        for i in range(4):
            z = 0.059 + i * 0.015
            top = 0.020 - 0.006 * i
            m.tube(
                [
                    centers[foot] + V((side * x, top - abs(x) * 0.27, z + x * 0.21))
                    for x in [-0.036, 0, 0.036]
                ],
                0.00265,
                rgb(0xF7ECDC),
                4,
                caps=False,
            )
        m.section = 1
    if kind == "student" and not getattr(m, "fitted_trim", False):
        m.section = 0
        m.anchor = {"Chest": 1}
        for i in range(2):
            m.tube(
                [
                    (-0.114, 1.14 + i * 0.015, -0.279),
                    (0, 1.14 + i * 0.015, -0.29),
                    (0.114, 1.14 + i * 0.015, -0.279),
                ],
                0.003,
                rgb(0x30292A),
                5,
                caps=False,
            )
        m.box((0.054, 1.12, -0.289), (0.009, 0.037, 0.005), rgb(0xA89173))


def generate(kind, public, mat, at):
    centers, parents, parts = source(public / "models/campus" / (RIGS[kind] + ".glb"))
    m = Suit()
    clothes(m, centers, parts, kind)
    m.offset = centers["Head"]
    m.stretch = V((1.015, 1.055, 1.026)) if kind == "student" else V((0.95, 1, 0.982))
    m.anchor = {"Head": 1}
    face(m, kind)
    name = "people-" + kind
    collection = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(collection)
    rig = bpy.data.armatures.new(name + "-bones")
    arm = bpy.data.objects.new(name + "-rig", rig)
    collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="EDIT")
    for key, base in centers.items():
        bone = rig.edit_bones.new(key)
        if parents[key]:
            bone.parent = rig.edit_bones[parents[key]]
        bone.head = blender(base)
        bone.tail = bone.head + V((0, 0, 0.056))
    bpy.ops.object.mode_set(mode="OBJECT")
    obj = m.make(collection, name, mat)
    for key in centers:
        group = obj.vertex_groups.new(name=key)
        for i, w in enumerate(m.weights):
            if key in w:
                group.add([i], w[key], "REPLACE")
    mod = obj.modifiers.new("Campus rig", "ARMATURE")
    mod.object = arm
    obj.parent = arm
    arm.location = blender(at)
