"""The central plane tree and a curved, slatted seat built around its roots."""

from math import sin, cos, tau, pi
from random import Random

from meshkit import Asset, V, rgb, sculpt_bole, bake_occlusion


def radial(a, r=1, h=0):
    return V((r * sin(a), h, r * cos(a)))


def plane_tree(palette):
    asset = Asset("wutong")
    trunk, twigs, canopy = asset["Platanus"], asset["Platanus.twig"], asset["Crown"]
    limbs = asset["Platanus.branch"]
    rng = Random(716)
    ran = rng.uniform
    up = V((0, 1, 0))

    # Fissures slowly twist as the bole branches into a sculptural open fan.
    def ridges(j, a):
        return (
            1
            + (0.055 + 0.10 / (1 + j * 0.75)) * sin(7 * a + 0.28 * j)
            + 0.048 * cos(4 * a - 0.19 * j)
            + 0.023 * sin(13 * a + 0.15 * j)
        )

    path = [
        V(x)
        for x in [
            (0, 0.29, 0),
            (0.02, 0.55, 0.04),
            (0.03, 0.81, 0.025),
            (0.11, 1.32, 0),
            (0.194, 2.02, -0.08),
            (0.21, 2.72, -0.09),
            (0.17, 3.16, -0.03),
            (-0.065, 3.61, 0.065),
            (-0.14, 4.08, 0.07),
            (-0.03, 4.66, 0.0),
            (0.21, 5.2, -0.03),
            (0.38, 5.8, 0.23),
            (0.55, 6.63, 0.36),
            (0.58, 7.6, 0.55),
        ]
    ]
    trunk.tube(
        path,
        [1.34, 1.18, 0.99, 0.83, 0.74, 0.75, 0.79, 0.75, 0.63, 0.53, 0.44, 0.38, 0.32, 0.14],
        lambda j, i: (0.49 + min(0.5, j * 0.11)) * (0.88 + 0.11 * sin(i * 2.4)),
        56,
        ridges,
        2.0,
    )
    for k in range(13):
        a = k * tau / 13 + ran(-0.16, 0.16)
        base = path[int(ran(2, 5))]
        roots = [
            base + radial(a, 0.43),
            radial(a, 0.79, 1.01),
            radial(a + 0.04, 1.16, 0.7),
            radial(a + 0.16, 1.65, 0.56),
            radial(a + 0.19, 2.19, 0.46),
            radial(a + 0.09, ran(2.5, 3.2), 0.36),
        ]
        trunk.tube(roots, [0.29, 0.33, 0.28, 0.19, 0.13, 0.025], 0.69, 12, ridges, 0.48)

    # Plane-tree atlas: nine different twigs. Point each from the stem into the light.
    def spray(p, direction, scale, density):
        az = ran(-pi, pi)
        for k in range(density):
            a = az + k * 2.39996
            axis = (direction * 0.56 + radial(a, 1, ran(-0.64, 1.07))).normalized()
            u = axis.orthogonal().normalized()
            twist = ran(-1.5, 1.5)
            side = (u * cos(twist) + axis.cross(u) * sin(twist)).normalized()
            height = scale * ran(1.03, 1.83)
            d = axis * height
            span = side * (height * ran(0.39, 0.6))
            start = p - axis * 0.085
            end = p + d
            tile = rng.choice([0, 0, 1, 2, 2, 3, 3, 4, 5, 6, 6, 8])
            x, y = tile % 3 / 3, tile // 3 / 3

            def uv(i, j):
                return (x + (0.012 + 0.976 * i) / 3, y + (0.012 + 0.976 * j) / 3)

            # Bake crown depth, cooler interior and gold tips. Gusts remain dynamic in Three.
            sun = min(
                1, max(0, 0.35 + (0.127 * end.y - 0.99) + ran(-0.32, 0.34) + 0.044 * (end.length - end.x))
            )
            tint = (0.31 + 0.69 * sun, 0.42 + 0.57 * sun, 0.27 + 0.39 * sun)
            mid = start.lerp(end, 0.52) + side.cross(axis) * 0.14
            corners = [start - span, start + span, mid + span, mid - span, end + span, end - span]
            uvs = [uv(0, 0), uv(1, 0), uv(1, 0.52), uv(0, 0.52), uv(1, 1), uv(0, 1)]
            ids = [
                canopy.vertex(pt, tex, tuple(t * f for t in tint))
                for pt, tex, f in zip(corners, uvs, [0.54, 0.61, 0.83, 0.89, 1, 1])
            ]
            canopy.face(ids[:4], True)
            canopy.face([ids[i] for i in (3, 2, 4, 5)], True)

    # Lower primary limbs sweep sideways above the bench. Upper leaders fill the skyline.
    for i in range(13):
        angle = 1.1 + 2.4 * i
        base = path[min(12, 4 + int(i * 1.16))]
        reach = (5.97 if i < 7 else 4.7 if i < 11 else 2.95) * ran(0.87, 1.1)
        rise = (5.01 if i < 5 else 4.54 if i < 10 else 5.7) * ran(0.87, 1.17)
        phase = ran(-pi, pi)
        trunkline = [base]
        for j in range(1, 12):
            t = j / 11
            a = angle + 0.22 * sin(phase + 5 * t) + ran(-0.032, 0.032)
            trunkline.append(
                base + radial(a, reach * t**1.13, rise * t**0.73 + 0.18 * sin(7 * t) + ran(-0.12, 0.14))
            )
        start = max(0.165, 0.487 - i * 0.035)
        radii = [0.032 + start * (1 - j / 11) ** 1.24 for j in range(12)]
        cut = next(j for j, r in enumerate(radii) if r < 0.109)
        trunk.tube(trunkline[: cut + 1], radii[: cut + 1], 0.92, 16, ridges, 0.85)
        limbs.tube(trunkline[cut - 1 :], radii[cut - 1 :], 0.8, 8, ridges, 0.49)
        for j in range(4, 12):
            pos = trunkline[j].lerp(trunkline[j - 1], ran(0.0, 0.73))
            a = angle + (-1 if j % 2 else 1) * ran(0.64, 1.98)
            ray = radial(a, ran(1.0, 2.24), ran(0.13, 2.09))
            branch = [pos, pos + ray * 0.41 + up * 0.19, pos + ray * 0.73 + radial(a + 1.55, 0.24), pos + ray]
            limbs.tube(branch, [0.093, 0.071, 0.044, 0.018], 0.83, 7, wrap=0.3, caps=False)
            for m in range(1, 5):
                joint = branch[min(m, 3)]
                drift = radial(a + ran(0.5, 1.82) * (-1 if m % 2 else 1), ran(0.48, 1.1), ran(-0.33, 1.09))
                if joint.y < 5.15:
                    drift.y += 0.5
                tip = joint + drift
                twigs.tube(
                    [joint, joint + drift * 0.56 + up * 0.11, tip],
                    [0.04, 0.025, 0.009],
                    0.82,
                    4,
                    wrap=0.16,
                    caps=False,
                )
                spray(tip, drift.normalized(), 0.89, 7)
            spray(branch[2], ray.normalized(), 1.04, 4)
    asset.finish(palette)
    sculpt_bole(asset.collection.objects["wutong-Platanus"])
    bake_occlusion(asset.collection, {"Platanus"}, {"Platanus"})


def plaza(palette):
    asset = Asset("tree-court")
    seat, trim, band = asset["Teak"], asset["SeatBase"], asset["Inlay"]
    rng = Random(2026)
    for i in range(176):
        angle = tau * i / 176
        # Wrap timber over the seat edge, chamfer the knee-side corner and pierce shadow gaps.
        profile = [
            (3.69, 0.485),
            (3.69, 0.566),
            (3.71, 0.581),
            (4.384, 0.581),
            (4.416, 0.567),
            (4.432, 0.528),
            (4.432, 0.16),
            (4.414, 0.139),
            (4.343, 0.139),
            (4.343, 0.483),
        ]
        tones = [rgb(t) for t in (0xAE7651, 0xBC835B, 0xB67951, 0xA36C4B, 0xC08461, 0xB57A50)]
        color = rng.choice(tones)
        rings = [[radial(angle + side * 0.0165, r, h) for r, h in profile] for side in (-1, 1)]
        seat.profile(rings, lambda j, k: tuple(c * (0.57 if k in (6, 7, 8) else 1) for c in color))
        if i % 2 == 0:
            for r in [3.77, 4.31]:
                top = radial(angle, r, 0.584)
                head = [top + radial(j * tau / 6, 0.008) for j in range(6)]
                trim.face([trim.vertex(p, (0, 0), 0.72) for p in head])
    for r0, r1, top in [(4.06, 4.365, 0.45), (3.635, 3.693, 0.54)]:
        for i in range(112):
            a, b = i * tau / 112, (i + 1) * tau / 112
            trim.quad(radial(a, r1, 0.06), radial(b, r1, 0.06), radial(b, r1, top), radial(a, r1, top), 0.64)
            trim.quad(radial(a, r0, top), radial(a, r1, top), radial(b, r1, top), radial(b, r0, top))
    # Individually cut stone pavers form the two radiating bands in the square.
    for radius, width, n in [(4.61, 0.36, 116), (5.765, 0.34, 120), (13.18, 0.19, 168), (20.53, 0.15, 188)]:
        for i in range(n):
            a, b = (i + 0.018) * tau / n, (i + 0.982) * tau / n
            band.quad(
                radial(a, radius - width / 2, 0.07),
                radial(a, radius + width / 2, 0.07),
                radial(b, radius + width / 2, 0.07),
                radial(b, radius - width / 2, 0.07),
                rng.uniform(0.65, 1),
            )
    asset.finish(palette)
