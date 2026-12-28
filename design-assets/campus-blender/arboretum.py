"""Branch-, shoot- and root-level prototypes in metres, +Y up."""

from random import Random
from math import sin, cos, tau
from meshkit import Asset, V, sculpt_bole, bake_occlusion
from grove import radial

UP = V((0, 1, 0))
TREES = {"plane": 0, "camphor": -13, "ginkgo": 12}


def tree(species, palette):
    focus = species == "plane"
    fan = species == "ginkgo"
    rng = Random({"plane": 4721, "camphor": 250, "ginkgo": 317}[species])
    ran = rng.uniform
    asset = Asset("tree-" + species, (TREES[species], 0, -10 if focus else -6))
    wood = asset["Platanus"]
    branch = asset["Platanus.bough"] if focus else wood
    leaves = asset["Crown"]

    # Vessel ridges wind around the stem, splitting into buttresses at soil level.
    def ridges(j, a):
        return (
            1
            + (0.05 + 0.14 / (1 + j)) * sin(a * 6 + j * 0.24)
            + 0.041 * cos(a * 4 - j * 0.1)
            + 0.02 * sin(13 * a + 0.18 * j)
        )

    def shoot(start, axis, density, scale):
        phase = ran(0, tau)
        for j in range(density):
            a = phase + j * 2.39996
            ray = (axis * 0.5 + radial(a, 1, ran(-0.76, 0.92))).normalized()
            perp = ray.orthogonal().normalized()
            tilt = ran(-1.26, 1.26)
            side = perp * cos(tilt) + ray.cross(perp) * sin(tilt)
            length = scale * ran(0.67, 1.22)
            span = side * length * ran(0.38, 0.55)
            mid = start + ray * length * 0.5 + ray.cross(side) * 0.125
            end = start + ray * length
            sun = max(
                0,
                min(
                    1,
                    0.28
                    + (0.108 * end.y - 0.82)
                    + 0.068 * (end.length - end.x * 0.64 - end.z * 0.53)
                    + ran(-0.28, 0.21),
                ),
            )
            tint = (0.27 + 0.71 * sun, 0.39 + 0.59 * sun, 0.28 + 0.42 * sun)
            index = rng.choice([0, 0, 2, 3, 3, 4, 5, 6, 6, 8]) if focus else rng.randrange(9)

            def vert(pt, u, v, ao):
                return leaves.vertex(
                    pt,
                    ((index % 3 + 0.012 + 0.976 * u) / 3, (index // 3 + 0.012 + 0.976 * v) / 3),
                    tuple(c * ao for c in tint),
                )

            p = start - ray * 0.1
            left, right = vert(p - span, 0, 0, 0.62), vert(p + span, 1, 0, 0.65)
            if focus:
                l, r = vert(mid - span, 0, 0.51, 0.82), vert(mid + span, 1, 0.51, 0.9)
                leaves.face((left, right, r, l), True)
                left, right = l, r
            leaves.face((left, right, vert(end + span, 1, 1, 1), vert(end - span, 0, 1, 1)), True)

    if focus:
        spine = [
            V(v)
            for v in [
                (0, 0.24, 0),
                (0.02, 0.52, 0.07),
                (0.07, 0.87, 0.1),
                (0.16, 1.64, 0.06),
                (0.05, 2.38, -0.04),
                (-0.19, 3.05, -0.08),
                (-0.23, 3.84, 0.12),
                (-0.05, 4.6, 0.31),
                (0.26, 5.5, 0.32),
                (0.49, 6.3, 0.4),
                (0.48, 7.1, 0.25),
                (0.38, 7.9, 0),
            ]
        ]
        radii = [1.28, 1.12, 0.95, 0.79, 0.73, 0.76, 0.66, 0.56, 0.445, 0.31, 0.23, 0.12]
    else:
        rise = 9.86 if fan else 7.44
        spine = [
            V((0.105 * sin(y * 0.96), y, 0.071 * cos(y * 1.57)))
            for y in [-0.1, 0.19, 0.55, 1.74, 2.51, 3.26, 4.1, 5.28, 6.1, rise]
        ]
        radii = [0.49, 0.345, 0.293, 0.246, 0.227, 0.197, 0.168, 0.123, 0.09, 0.029]
    wood.tube(spine, radii, 0.94, 36 if focus else 10, ridges, 2 if focus else 1)
    for i in range(12 if focus else 6):
        a = i * 2.4 + ran(-0.16, 0.16)
        r = ran(2.5, 3.4) if focus else ran(0.94, 1.42)
        h = 0.46 if focus else 0
        root = [
            spine[3] + radial(a, r * 0.124),
            radial(a, r * 0.27, h + 0.52),
            radial(a + 0.07, r * 0.43, h + 0.21),
            radial(a - 0.07, r * 0.68, h + 0.061),
            radial(a + 0.1, r, h - 0.049),
        ]
        wood.tube(
            root,
            [x * (1 if focus else 0.38) for x in [0.274, 0.32, 0.265, 0.142, 0.02]],
            0.72,
            9 if focus else 5,
            caps=False,
        )
    for i in range(12 if focus else 13 if fan else 10):
        if focus:
            # A low eastward arm frames the main walk, with open sky around the upper forks.
            a, r, h, k = [
                (0.86, 7.1, 4.25, 4),
                (-0.88, 6.4, 5.1, 4),
                (2.18, 7.52, 5.92, 5),
                (-2.47, 7.24, 4.7, 5),
                (0.08, 5.4, 5.76, 6),
                (1.52, 6.53, 5.07, 6),
                (-1.6, 5.66, 5.76, 7),
                (3.06, 5.21, 5.46, 7),
                (0.67, 4.28, 5.95, 8),
                (-0.82, 3.64, 6.25, 9),
                (2.29, 3.52, 5.73, 10),
                (-2.43, 2.4, 5.56, 11),
            ][i]
            start = spine[k]
            width = max(0.146, 0.49 - 0.032 * i)
        else:
            a = i * 2.4
            t = i / (12 if fan else 9)
            start = spine[4 + int(t * 4.9)]
            r = ran(2.5, 3.65) * (1 - 0.53 * t) if fan else ran(3.26, 4.27) * (1 - 0.55 * t)
            h = ran(2.15, 3.64) if fan else ran(1.55, 2.65)
            if fan:
                start = start.lerp(spine[-1], t * 0.68)
            width = 0.105 * (1 - 0.52 * t)
        steps = 10 if focus else 5
        limb = [start]
        phase = ran(0, tau)
        for j in range(1, steps + 1):
            t = j / steps
            az = a + 0.2 * sin(phase + 5.3 * t) + ran(-0.05, 0.05)
            height = h * (t**0.74 + 0.056 * sin(t * 8)) + ran(-0.16, 0.16)
            limb.append(start + radial(az, r * t**1.22, height))
        thick = [0.021 + width * (1 - j / steps) ** 1.3 for j in range(steps + 1)]
        if focus:
            cut = next(j for j, w in enumerate(thick) if w < 0.111)
            wood.tube(limb[: cut + 1], thick[: cut + 1], 0.98, 15, ridges, 0.92)
            branch.tube(limb[cut - 1 :], thick[cut - 1 :], 0.92, 7, wrap=0.36, caps=False)
        else:
            branch.tube(limb, thick, 0.83, 5, wrap=0.38, caps=False)
        for j in range(3 if not focus else 4, steps + 1):
            origin = limb[j].lerp(limb[j - 1], ran(0, 0.67))
            az = a + (1 if j % 2 else -1) * ran(0.61, 1.93)
            ray = radial(az, ran(1.14, 2.27) if focus else ran(0.6, 1.34), ran(0.37, 1.83))
            bow = [
                origin,
                origin + ray * 0.37 + UP * 0.14,
                origin + ray * 0.76 + radial(az + 1.57, 0.135),
                origin + ray,
            ]
            branch.tube(
                bow,
                [0.082, 0.061, 0.038, 0.009] if focus else [0.047, 0.026, 0.015, 0.007],
                0.82,
                6 if focus else 4,
                wrap=0.24,
                caps=False,
            )
            if not focus:
                shoot(bow[2], ray.normalized(), 9, 1.36)
                shoot(bow[3], ray.normalized(), 11, 1.68)
                continue
            for n in range(5):
                joint = bow[min(1 + n // 2, 3)]
                d = radial(az + (-1 if n % 2 else 1) * ran(0.6, 1.95), ran(0.55, 1.61), ran(-0.31, 1.19))
                if joint.y < 5.4:
                    d.y += 0.43
                tip = joint + d
                branch.tube(
                    [joint, joint + d * 0.62 + UP * 0.116, tip],
                    [0.032, 0.021, 0.006],
                    0.72,
                    4,
                    wrap=0.156,
                    caps=False,
                )
                shoot(tip, d.normalized(), 9, 0.84 + 0.26 * (n / 4))
            shoot(bow[3], ray.normalized(), 6, 1.19)
    if not focus:
        shoot(spine[-1], UP, 20, 1.66)
    asset.finish(palette)
    if focus:
        sculpt_bole(asset.collection.objects["tree-plane-Platanus"])
        bake_occlusion(asset.collection, {"Platanus"}, {"Platanus"})
