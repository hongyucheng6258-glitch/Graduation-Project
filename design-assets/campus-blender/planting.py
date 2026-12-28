"""Low-cost botanical prototypes, staged beside the lake for the artist."""

from math import sin, cos, tau
from random import Random
from meshkit import Asset, V, rgb

UP = V((0, 1, 0))
KINDS = {"WillowWood", "Streamers", "BayLaurel", "Panicle", "Sedge"}


def polar(a, r, y):
    return V((sin(a) * r, y, cos(a) * r))


def blade(batch, base, end, across, fold, low, high):
    # Two folded triangles have a pronounced midrib and a light-catching tip.
    spine = base.lerp(end, 0.48) + fold
    ids = [
        batch.vertex(point, tex, color)
        for point, tex, color in [
            (base, (0.5, 0), low),
            (spine - across, (0, 0.46), low),
            (end, (0.5, 1), high),
            (spine + across, (1, 0.46), high),
        ]
    ]
    batch.face((ids[0], ids[1], ids[2]))
    batch.face((ids[0], ids[2], ids[3]))


def hanging_tree(asset, rng):
    wood, leaves = asset["WillowWood"], asset["Streamers"]
    bark = rgb(0x6F5945)
    ran = rng.uniform
    stem = [
        V(x)
        for x in [
            (0, 0, 0),
            (0.17, 0.62, 0),
            (0.14, 1.37, 0.06),
            (-0.05, 2.09, 0.07),
            (-0.14, 2.72, 0.14),
            (0.23, 3.34, 0.28),
            (0.52, 4.43, 0.42),
        ]
    ]
    wood.tube(
        stem,
        [0.61, 0.4, 0.33, 0.33, 0.37, 0.26, 0.1],
        bark,
        12,
        lambda j, a: 1 + cos(a * 5 + j * 0.23) * 0.12,
    )
    for i in range(10):
        a = i * 2.39996
        root = stem[3 + i // 3]
        d = ran(2.68, 4.47)
        h = ran(2.19, 3.8)
        curve = [
            root,
            root + polar(a - 0.21, d * 0.23, 0.93),
            root + polar(a, d * 0.51, h * 0.8),
            root + polar(a + 0.2, d * 0.81, h),
            root + polar(a, d, h * 0.94),
        ]
        wood.tube(curve, [0.186, 0.145, 0.097, 0.059, 0.018], bark, 7, caps=False)
        for k in range(6):
            start = curve[2 + k // 2]
            az = a + (-1 if k % 2 else 1) * ran(0.49, 1.67)
            top = start + polar(az, ran(0.91, 1.7), ran(0.38, 1.22))
            wood.tube(
                [start, start.lerp(top, 0.58) + UP * 0.24, top], [0.049, 0.027, 0.009], bark, 4, caps=False
            )
            for j in range(12):
                turn = j * 2.4 + a
                reach = ran(0.46, 1.64)
                # Leave headroom for riders on the boardwalk under the smallest instance.
                clearance = 3.34 + 0.26 * sin(az * 5) + 0.16 * cos(turn * 2)
                length = min(top.y - clearance, ran(0.98, 5.04))
                width = ran(0.086, 0.175)
                phase = ran(0, tau)
                tint = rgb(rng.choice([0x708941, 0x769448, 0xA4B95F, 0x819A3B, 0x94A848, 0x587941]))
                for n in range(6):
                    t = n / 5
                    point = (
                        top
                        + polar(turn, reach * (1 - (1 - t) ** 4), 0.49 * sin(t * 4.14) - length * t**1.47)
                        + polar(turn + 1.57, 0.169 * sin(t * 8 + phase), 0)
                    )
                    span = polar(turn + 1.42 + 0.69 * cos(t * 5), width * (1.1 - 0.82 * t * t), 0.035)
                    col = tuple(
                        min(1, c * (0.81 + 0.24 * sin(t * 2.73) + 0.21 * cos(t * 14 + phase))) for c in tint
                    )
                    left = leaves.vertex(point - span, (0, t), col)
                    right = leaves.vertex(point + span, (1, t), col)
                    if n:
                        leaves.face((left - 2, right - 2, right, left), True)


def shrubs(asset, rng):
    rand = rng.uniform
    bush, flowers, grass = asset["BayLaurel"], asset["Panicle"], asset["Sedge"]
    for i in range(19):
        a = i * 2.4
        r = 0.53 * (i / 19) ** 0.53
        h = (0.74 - r * 0.64) * rand(0.74, 1.19)
        end = polar(a, r, h)
        for j in range(7):
            t = 0.35 + 0.09 * j
            start = end * t
            az = j * 2.4 + a
            tip = start + polar(az, rand(0.113, 0.265), rand(0.034, 0.185))
            mid = polar(az + 1.57, rand(0.035, 0.083), rand(-0.021, 0.021))
            shade = rgb(rng.choice([0x688335, 0x789641, 0x859638, 0x59783A, 0xA2B043, 0x749244]))
            blade(bush, start, tip, mid, UP * 0.047, tuple(v * (0.18 + t * 0.33) for v in shade), shade)
    for i in range(38):
        a = i * 2.4
        rad = 0.277 * (i / 38) ** 0.62
        mid = polar(a, rad, 0.87 - rad * 0.53 + rand(-0.09, 0.051))
        normal = polar(a, rad, 0.34 - rad).normalized()
        width = polar(a + 1.57, 0.055, 0)
        shade = rgb(rng.choice([0xFFF2C3, 0xFBF7DC, 0xE1E1A8, 0xC1D080]))
        low = tuple(0.56 * v for v in shade)
        for side in [-1, 1]:
            blade(
                flowers,
                mid,
                mid + width * side + normal * 0.039,
                normal.cross(width) * 0.57,
                normal * 0.019,
                low,
                shade,
            )
    for j in range(42):
        a = j * 2.4
        start = polar(a, rand(0.03, 0.13), 0)
        tip = polar(a, rand(0.147, 0.44), rand(0.22, 0.59))
        blade(grass, start, tip, polar(a + 1.57, 0.022, 0), UP * 0.112, rgb(0x455225), rgb(0xAAAC53))


def generate(palette):
    kit = Asset("campus-garden", (-49, 0, 18))
    rng = Random(341)
    hanging_tree(kit, rng)
    shrubs(kit, rng)
    kit.finish(palette)
