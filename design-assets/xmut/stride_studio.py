"""Author in-place cycles on the campus armatures, sample their control F-curves for Three.js."""

import json
import bpy
from math import sqrt, sin
from mathutils import Euler, Vector as V

# First half-cycle from ipsilateral heel strike, in mm and milliradians.
# Hip offset, compression, pelvic yaw/roll, lean, chest counter-rotation,
# wrist depth and rise. Hand, lift and ankle tracks cover a full stride.
CYCLES = {
    "walk": (
        34,
        0.78,
        0.49,
        [
            (0, 50, -91, 10, 20, 112),
            (14, 55, -75, 29, 35, 110),
            (27, 31, -39, 32, 21, 75),
            (34, 17, 31, 16, 13, 5),
            (0, 50, 91, -10, 20, -112),
        ],
        [-138, -112, -14, 135, 255, 228, 108, -45],
        [72, 58, 28, 44, 102, 94, 43, 35],
        [0, 0, 0, 0, 0, 0, 0, 2, 18, 56, 84, 80, 58, 37, 19, 8],
        [-142, 0, 0, 0, 0, 0, 47, 169, 302, 416, 382, 249, 78, -55, -156, -191],
    ),
    "brisk": (
        28,
        0.837,
        0.465,
        [
            (4, 62, -135, 8, 40, 154),
            (22, 65, -115, 38, 61, 162),
            (33, 32, -52, 47, 41, 108),
            (23, 20, 58, 23, 29, -8),
            (-4, 62, 135, -8, 40, -154),
        ],
        [-175, -146, -3, 206, 314, 281, 136, -58],
        [105, 82, 33, 68, 143, 116, 55, 49],
        [0, 0, 0, 0, 0, 0, 0, 6, 32, 90, 122, 103, 72, 45, 25, 8],
        [-172, 0, 0, 0, 0, 0, 76, 236, 416, 526, 461, 301, 111, -55, -179, -218],
    ),
    "run": (
        16,
        1.16,
        0.272,
        [
            (9, 46, -105, 11, 164, 182),
            (17, 91, -56, 38, 218, 217),
            (22, 38, 15, 54, 202, 118),
            (11, -12, 84, 22, 148, -44),
            (-9, 46, 105, -11, 164, -182),
        ],
        [-116, -145, 23, 301, 440, 394, 208, 19],
        [212, 167, 126, 252, 395, 307, 211, 186],
        [0, 0, 0, 0, 13, 72, 168, 257, 312, 296, 224, 149, 95, 59, 31, 11],
        [-61, 0, 0, 58, 240, 550, 903, 1111, 1051, 886, 680, 399, 206, 92, -44, -109],
    ),
}
TRACKS = ("lateral", "sink", "twist", "roll", "lean", "chest", "swing", "rise", "lift", "toe")
SAMPLES = 48


def curves(rig, name):
    frames, step, stance, body, *limbs = CYCLES[name]
    rig.animation_data_clear()
    for j, channel in enumerate(TRACKS):
        # Duplicate a key either side so cyclic Bezier tangents match at the seam.
        if j < 6:
            sign = -1 if j in (0, 2, 3, 5) else 1
            keys = [row[j] for row in body[:-1]]
            keys += [x * sign for x in keys]
        else:
            keys = limbs[j - 6]
        for i in range(-1, len(keys) + 2):
            rig[channel] = keys[i % len(keys)] / 1000.0
            rig.keyframe_insert(
                data_path=f'["{channel}"]', frame=1 + i * frames / len(keys), group="Motion controls"
            )
    a = rig.animation_data.action
    a.use_frame_range = True
    a.frame_start = 1
    a.frame_end = 1 + frames
    a.name = name + " · " + rig.name.split("-")[1]
    a.use_fake_user = True
    # Crop the overhang after sampling: each clip includes a matching final pose.
    values = {}
    for channel in TRACKS:
        fc = a.fcurves.find(f'["{channel}"]')
        values[channel] = [round(fc.evaluate(1 + i * frames / SAMPLES) * 1000) for i in range(SAMPLES)]
        for j in (-1, 0):
            fc.keyframe_points.remove(fc.keyframe_points[j])
    return a, dict(controls=values, support=stance, step=step, frames=frames)


def bake(rig, clip):
    """Two-bone solution in Y-up armature coordinates, including the hand target."""
    controls = clip["controls"]
    bones = rig.pose.bones
    centers = {}
    for b in rig.data.bones:
        x, y, z = b.head_local
        centers[b.name] = V((x, z, -y))

    for k in range(SAMPLES + 1):
        frame = 1 + k * clip["frames"] / SAMPLES

        def sample(channel, offset=0):
            return controls[channel][(k + offset) % SAMPLES] * 0.001

        offset = V((sample("lateral"), -sample("sink"), 0))
        hip = bones["Hips"]
        hip.location = offset
        hip.keyframe_insert(data_path="location", frame=frame)

        def pose(name, q):
            bone = bones[name]
            bone.rotation_mode = "QUATERNION"
            bone.rotation_quaternion = q
            bone.keyframe_insert(data_path="rotation_quaternion", frame=frame)
            return q

        pelvis = pose("Hips", Euler((0.034, sample("twist"), sample("roll"))).to_quaternion())
        spine = pose(
            "Spine", Euler((sample("lean"), -sample("twist"), -0.72 * sample("roll"))).to_quaternion()
        )
        chest = pose("Chest", Euler((-0.017, sample("chest"), 0)).to_quaternion())
        pose("Neck", Euler((-0.71 * sample("lean"), -0.45 * sample("chest"), 0)).to_quaternion())
        pose("Head", Euler((-0.013, -0.45 * sample("chest"), 0)).to_quaternion())

        def solve(suffix, limb, tip, parent, target, pole, orientation):
            upper, lower, end = "Upper" + limb + suffix, "Lower" + limb + suffix, tip + suffix
            u, v = centers[lower] - centers[upper], centers[end] - centers[lower]
            a, b = u.length, v.length
            axis = target.normalized()
            d = min(a + b - 0.00001, max(abs(a - b) + 0.0001, target.length))
            along = (d * d + a * a - b * b) / (2 * d)
            bend = (pole - axis * pole.dot(axis)).normalized() * sqrt(max(0, a * a - along * along))
            qa = u.rotation_difference(axis * along + bend)
            qb = v.rotation_difference(axis * (d - along) - bend)
            pose(upper, parent.inverted() @ qa)
            pose(lower, qa.inverted() @ qb)
            pose(end, qb.inverted() @ orientation)

        for side, suffix, i in [(1, "_L", 0), (-1, "_R", SAMPLES // 2)]:
            p = ((k + i) % SAMPLES) / SAMPLES
            stance = clip["support"]
            step = clip["step"]
            t = max(0, (p - stance) / (1 - stance))
            z = (
                step * (stance - 2 * p)
                if p < stance
                else step * stance * (2 * t * t * (3 - 2 * t) - 1)
                - step * (1 - stance) * t * (1 - t) * (1 - 2 * t)
            )
            toe = sample("toe", i)
            target = centers["Foot" + suffix] + V(
                (0, sample("lift", i) + (0.15 if toe > 0 else 0.067) * abs(sin(toe)), z)
            )
            start = centers["Hips"] + offset + pelvis @ (centers["UpperLeg" + suffix] - centers["Hips"])
            solve(
                suffix,
                "Leg",
                "Foot",
                pelvis,
                target - start,
                V((side * 0.1, 0, 1)),
                Euler((toe, side * 0.057, 0)).to_quaternion(),
            )
            target = V((side * 0.068, -0.53 + sample("rise", i), sample("swing", i)))
            hand = centers["Fingers" + suffix] - centers["Hand" + suffix]
            palm = hand.rotation_difference(V((-0.06 * side, -1, 0.22 + 3.3 * sample("rise", i))))
            solve(suffix, "Arm", "Hand", pelvis @ spine @ chest, target, V((side * 0.29, -0.36, -1)), palm)
            pose("Fingers" + suffix, Euler((0, 0, -side * 0.43)).to_quaternion())


def studio(path):
    scene = bpy.context.scene
    scene.render.fps = 30
    scene.frame_start, scene.frame_end = 1, 144
    clips = {}
    for kind in ["student", "denim", "cream"]:
        rigs = []
        for i in range(4):
            objects = bpy.data.collections[f"atelier-{kind}-{i}"].all_objects
            rig = next(o for o in objects if o.type == "ARMATURE")
            mesh = next(o for o in objects if o.type == "MESH")
            mesh.data.shape_keys.animation_data_clear()
            for key in mesh.data.shape_keys.key_blocks:
                key.value = 0.21 if key.name == "Smile" else 0
            rig.animation_data_clear()
            rigs.append(rig)
        actions = []
        for name in CYCLES:
            action, clip = curves(rigs[0], name)
            bake(rigs[0], clip)
            for fc in action.fcurves:
                fc.modifiers.new("CYCLES")
            actions.append(action)
            clips[name] = clip
        for i, rig in enumerate(rigs):
            for key in TRACKS:
                rig[key] = 0.0
            anim = rig.animation_data_create()
            anim.action = actions[[1, 0, 2, 1][i]]
            # Blender 4.5 does not automatically bind a sibling rig to
            # the action slot whose name matches only the first armature.
            anim.action_slot = anim.action.slots[0]
    for obj in scene.objects:
        if obj.name.startswith("Parka"):
            obj.hide_set(True)
            obj.hide_render = True
    for frame in (1, 6, 10):
        scene.frame_set(frame)
        for rig in [o for o in scene.objects if o.type == "ARMATURE"]:
            if rig.animation_data.action_slot is None or rig.pose.bones["Hips"].location.length < 0.001:
                raise ValueError("Missing animation binding on " + rig.name)
    scene.frame_set(1)
    bpy.context.view_layer.update()
    path.write_text(json.dumps(clips, separators=(",", ":")) + "\n")
    print("BAKED", path)
