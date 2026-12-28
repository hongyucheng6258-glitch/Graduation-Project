"""Performance studio. Mesh, expression shapes, hand controls and greeting keyframes."""

import json
import bpy
from math import radians, sin, cos, tau, pi, hypot, atan2
from mathutils import Quaternion
from meshkit import V, blender, Batch, material, rgb
from students import clothes, source, RIGS
from cast_face import mm, model_face, gauss
from cast_hair import draw_hair

ASSETS = {"cast-" + kind: {"CampusCast"} for kind in RIGS}
HANDLES = ["UpperArm_R", "LowerArm_R", "Hand_R"]
SHAPES = ["Blink", "Smile", "Sway"]


class Actor(Batch):
    def __init__(self):
        super().__init__()
        self.anchor = {}
        self.offset = V()
        self.scale = V((1, 1, 1))
        self.weights = []
        self.section = 0
        self.deltas = {name: {} for name in SHAPES}

    def delta(self, name, i, local):
        self.deltas[name][i] = V(blender(mm(local) * self.scale))

    def vertex(self, p, uv, tint):
        weight = self.anchor
        v = V(p)
        if self.section == 1 and not self.offset.length and abs(v.x) < 0.14:
            neck = self.centers["Neck"]
            a = v - neck
            if a.y > -0.02:
                radius = hypot(a.x, a.z)
                k = min(1, 0.034 / max(radius, 0.001))
                v.x *= k
                v.z = neck.z + a.z * k
                tint = tuple(c * (0.71 - 0.20 * min(1, a.y / 0.057)) for c in tint)
        for suffix, side in [("_L", 1), ("_R", -1)]:
            hand = "Hand" + suffix
            if self.section == 1 and weight.get(hand) == 1:
                d = v - self.centers[hand]
                t = side * d.x * 0.643 - d.y * 0.766
                if t > 0.063 and abs(d.z) < 0.041:
                    f = min(1, (t - 0.063) * 25)
                    weight = {hand: 1 - f, "Fingers" + suffix: f}
        self.weights.append(weight)
        region = self.section
        u, vv = uv if region in [5, 6] else (0.5, 0)
        i = super().vertex(self.offset + v * self.scale, ((region + 0.82 * (u - 0.5)) / 8, vv), tint)
        if self.anchor.get("Head") == 1 and region in [1, 7]:
            x, y, z = v * 1000
            if z > 53:
                cheek = gauss(abs(x) - 34, y - 40, 17, 16)
                mouth = gauss(abs(x) - 23, y - 2, 14, 14)
                self.delta(
                    "Smile",
                    i,
                    (1.9 * mouth * (1 if x > 0 else -1), 5.6 * mouth + 1.9 * cheek, 1.3 * cheek - mouth),
                )
        return i


def keyframes(rig, obj, centers):
    # Upper arm, elbow and wrist in the chest frame. Reproject to each parent.
    bones = rig.pose.bones
    for side in [-1, 1]:
        b = bones["UpperArm_R" if side < 0 else "UpperArm_L"]
        b.rotation_quaternion = Quaternion((0, 0, 1), -side * 0.59)
    for frame, amount, tilt in [
        (1, 0, 0),
        (6, 0.22, 0),
        (12, 0.76, -0.1),
        (17, 1, -0.26),
        (23, 1, 0.23),
        (29, 1, -0.24),
        (35, 1, 0.18),
        (40, 0.93, -0.08),
        (48, 0.41, 0),
        (55, 0, 0),
        (72, 0, 0),
    ]:
        upper = V((-0.643, -0.766, 0))

        def align(direction):
            return upper.rotation_difference(V(direction).normalized())

        shoulder = align((-0.69, -0.32, 0.48))
        elbow = shoulder.inverted() @ align((-0.16, 0.92, 0.38))
        # Roll the wrist until the palm faces the guest instead of showing its edge.
        axis = V((tilt, 1, 0.07)).normalized()
        palm = align(axis)
        inward = palm @ V((0.766, -0.643, 0)).normalized()
        facing = V((0, 0, 1))
        facing = (facing - axis * facing.dot(axis)).normalized()
        twist = atan2(axis.dot(inward.cross(facing)), inward.dot(facing))
        wrist = (shoulder @ elbow).inverted() @ Quaternion(axis, twist) @ palm
        for i, (name, target) in enumerate(zip(HANDLES, [shoulder, elbow, wrist])):
            bone = bones[name]
            relaxed = Quaternion((0, 0, 1), 0.59) if i == 0 else Quaternion()
            bone.rotation_quaternion = relaxed.slerp(target, amount)
            bone.keyframe_insert(data_path="rotation_quaternion", frame=frame)
        for s in [-1, 1]:
            b = bones["Fingers_R" if s < 0 else "Fingers_L"]
            b.rotation_quaternion = Quaternion((0, 0, 1), -s * (0.25 - 0.21 * amount))
            b.keyframe_insert(data_path="rotation_quaternion", frame=frame)
        for name, k in [("Neck", 0.054), ("Spine", 0.023), ("Chest", 0.044)]:
            bone = bones[name]
            bone.rotation_quaternion = Quaternion((1, 0, 0), k * amount * sin((frame - 6) * pi / 27))
            bone.keyframe_insert(data_path="rotation_quaternion", frame=frame)
    for name, keys in [
        ("Blink", [(1, 0), (9, 0), (11, 1), (14, 0), (54, 0), (56, 1), (59, 0), (72, 0)]),
        ("Smile", [(1, 0.08), (11, 0.49), (18, 1), (39, 0.92), (55, 0.47), (72, 0.08)]),
        ("Sway", [(1, 0.13), (18, 0.64), (33, 0.12), (45, 0.36), (64, 0.08), (72, 0.13)]),
    ]:
        key = obj.data.shape_keys.key_blocks[name]
        for frame, v in keys:
            key.value = v
            key.keyframe_insert(data_path="value", frame=frame)


def make_actor(kind, public, mat, x, design=None):
    centers, parents, parts = source(public / "models/campus" / (RIGS[kind] + ".glb"))
    for side, suffix in [(-1, "_R"), (1, "_L")]:
        key = "Fingers" + suffix
        centers[key] = centers["Hand" + suffix] + V((side * 0.643, -0.766, 0)) * 0.065
        parents[key] = "Hand" + suffix
    m = design if design is not None else Actor()
    m.centers = centers
    clothes(m, centers, parts if design is None else design.pattern(parts), kind)
    # A raised, ribbed crew collar bridges the shaped neckline and the shirt.
    m.anchor = {"Neck": 1}
    m.section = 1
    # Continuous skin under the neckline. Smoothly blend the jaw end to the head.
    m.offset = centers["Neck"]
    skin = rgb(0xCC926E if kind == "student" else 0xE2A888)
    m.profile(
        [
            [mm((sin(i * tau / 32) * r, h, cos(i * tau / 32) * r * 0.96 + z)) for i in range(32)]
            for h, r, z in [(-6, 57, 1), (20, 48, 1), (35, 46, 3), (53, 44, 7), (76, 44, 11), (94, 46, 14)]
        ],
        lambda j, i: tuple(c * (0.86 - 0.056 * j + 0.06 * cos(tau * i / 32)) for c in skin),
        smooth=True,
    )
    m.offset = V()
    m.section = 2
    radius = {"denim": 0.067, "student": 0.069, "cream": 0.08}[kind]
    y = {"denim": 0.01, "student": 0.015, "cream": 0.018}[kind]

    def edge(a, r, h):
        return centers["Neck"] + V((sin(a) * r, h + 0.007 * (1 - cos(a)), cos(a) * r * 0.93 + 0.005))

    rings = [
        [edge(i * tau / 48, r, h) for i in range(48)]
        for r, h in [
            (radius + 0.015, y - 0.023),
            (radius + 0.01, y - 0.009),
            (radius, y + 0.003),
            (radius - 0.009, y + 0.007),
            (0.046, y + 0.003),
            (0.041, y - 0.005),
        ]
    ]
    m.profile(rings, lambda j, i: (0.74 - 0.064 * (i % 2) - 0.12 * abs(2 - j),) * 3, smooth=True, caps=False)
    m.tube(
        [edge(i * tau / 48, radius + 0.001, y + 0.003) for i in range(49)],
        0.0014,
        (0.88, 0.86, 0.78),
        5,
        caps=False,
    )
    if design is not None:
        design.finish()
    elif kind == "denim":
        # Cording sewn along the jacket placket.
        m.anchor = {"Chest": 1}
        p = centers["Chest"]
        for side in [-1, 1]:
            m.tube(
                [
                    p + mm((side * x, h, z))
                    for x, h, z in [
                        (26, 227, 55),
                        (31, 207, 70),
                        (34, 180, 85),
                        (35, 140, 111),
                        (37, 98, 131),
                        (38, 43, 133),
                        (39, 18, 123),
                    ]
                ],
                0.0023,
                (0.78, 0.72, 0.61),
                6,
            )
    m.anchor = {"Head": 1}
    m.offset = centers["Head"]
    m.scale = V((0.971, 1.016, 1)) if kind == "student" else V((0.927, 0.992, 0.978))
    if design is not None:
        design.fit_head()
    model_face(m, kind)
    draw_hair(m, kind)
    name = design.name if design is not None else "cast-" + kind
    collection = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(collection)
    rig = bpy.data.objects.new(name + "-rig", bpy.data.armatures.new(name + "-bones"))
    collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    for key, base in centers.items():
        bone = rig.data.edit_bones.new(key)
        if parents[key]:
            bone.parent = rig.data.edit_bones[parents[key]]
        bone.head = blender(base)
        bone.tail = bone.head + V((0, 0, 0.047))
    bpy.ops.object.mode_set(mode="OBJECT")
    obj = m.make(collection, name, mat)
    groups = {n: obj.vertex_groups.new(name=n) for n in centers}
    for i, influence in enumerate(m.weights):
        for n, w in influence.items():
            if w > 0:
                groups[n].add([i], w, "REPLACE")
    obj.shape_key_add(name="Basis")
    for key, offsets in m.deltas.items():
        shape = obj.shape_key_add(name=key, from_mix=False)
        for i, d in offsets.items():
            shape.data[i].co += d
    obj.modifiers.new("Student rig", "ARMATURE").object = rig
    obj.parent = rig
    rig.location = (x, 0, 0)
    keyframes(rig, obj, centers)
    return rig, obj


def setup(public, atelier=None):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    mat = material("CampusCast", 0xFFFFFF, 0.65)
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
    if atelier:
        atelier(public, mat)
    else:
        for i, kind in enumerate(RIGS):
            make_actor(kind, public, mat, (i - 1) * 1.27)
    scene = bpy.context.scene
    scene.frame_end = 72
    scene.render.fps = 24
    scene.frame_set(1)
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 16
    scene.render.resolution_x = 1600
    scene.render.resolution_y = 1040
    scene.world = bpy.data.worlds.new("Portrait studio")
    scene.world.use_nodes = True
    scene.world.node_tree.nodes["Background"].inputs[0].default_value = (0.42, 0.5, 0.62, 1)
    for at, power, size, tone in [
        ((-2.7, 3.8, 3.6), 270, 3, (1, 0.88, 0.76)),
        ((2.2, 2.7, -1), 330, 2, (0.77, 0.88, 1)),
    ]:
        bpy.ops.object.light_add(type="AREA", location=blender(at))
        obj = bpy.context.object
        obj.rotation_euler = (V((0, 0, 1.5)) - obj.location).to_track_quat("-Z", "Y").to_euler()
        obj.data.energy = power
        obj.data.size = size
        obj.data.color = tone
    for name, x, y, distance, angle in [
        ("全身与挥手", 0, 1, 4.6, 53),
        ("校园向导", -1.27, 1.55, 0.97, 32),
        ("图书管理员", 0, 1.51, 0.97, 32),
        ("学习助教", 1.27, 1.61, 0.97, 32),
    ]:
        bpy.ops.object.camera_add(location=blender((x, y, distance)), rotation=(pi * 0.5, 0, 0))
        cam = bpy.context.object
        cam.data.angle = radians(angle)
        cam.name = name
        if name == "校园向导":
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


def rest_pose(assets=ASSETS):
    # Save sampled pose curves in the mesh node's GLB extras. Exclude the staged
    # scene coordinates and the preview action from the exported bind matrices.
    scene = bpy.context.scene
    for name in assets:
        objects = bpy.data.collections[name].all_objects
        rig = next(o for o in objects if o.type == "ARMATURE")
        mesh = next(o for o in objects if o.type == "MESH")
        keys = mesh.data.shape_keys
        samples = []
        for frame in range(1, 73, 2):
            scene.frame_set(frame)
            data = []
            for b in HANDLES:
                # Blender interpolates quaternion components on independent F-curves.
                q = rig.pose.bones[b].rotation_quaternion.normalized()
                data.extend([q.x, q.y, q.z, q.w])
            data.extend(
                [rig.pose.bones["Neck"].rotation_quaternion.x * 2]
                + [keys.key_blocks[s].value for s in SHAPES]
            )
            samples.append([round(x, 5) for x in data])
        mesh["greeting"] = json.dumps(samples, separators=(",", ":"))
        rig.animation_data_clear()
        keys.animation_data_clear()
        for k in keys.key_blocks:
            k.value = 0
        for bone in rig.pose.bones:
            bone.matrix_basis.identity()
        rig.data.pose_position = "REST"
    scene.frame_set(1)
