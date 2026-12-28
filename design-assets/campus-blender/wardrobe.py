"""Head-space accessories. All lengths are in metres, pivots coincide with the Head bone."""

from math import sin, cos, pi
from random import Random

from meshkit import Asset, rgb

PARTS = {"Wave", "Cap", "Cans", "Scarf"}


def generate(palette):
    kit = Asset("campus-style")
    hair, cap, cans, scarf = (kit[m] for m in ["Wave", "Cap", "Cans", "Scarf"])
    rng = Random(361)
    # Swept fringe, long loose layers and two face-framing wisps.
    for side in [-1, 1]:
        for i in range(9):
            f = i / 8
            r = 0.011 + 0.003 * sin(3 * i)
            shade = rgb(rng.choice([0x37272A, 0x49312D, 0x342326, 0x2C2120]))
            hair.tube(
                [
                    (-0.025, 0.159, 0.075 - f * 0.013),
                    (0.041 * side, 0.156 - 0.022 * f, 0.096 - 0.06 * f),
                    (0.077 * side, 0.109, 0.071 - 0.096 * f),
                    (0.085 * side, 0.025, 0.064 - 0.115 * f),
                    ((0.087 + 0.004 * sin(i)) * side, -0.05, 0.048 - 0.127 * f),
                    (0.092 * side, -0.123 + 0.016 * cos(i), 0.067 - 0.17 * f),
                    (0.074 * side, -0.146 + 0.026 * sin(i), 0.078 - 0.171 * f),
                ],
                [0.009, r * 1.47, 0.016, r, r * 0.82, r * 0.66, 0.002],
                shade,
                5,
                caps=False,
            )
        for i in range(6):
            f = i / 6
            x = (0.016 + 0.052 * f) * side
            hair.tube(
                [
                    (x, 0.109, -0.057),
                    (x, 0.02, -0.082),
                    (x + 0.007 * side, -0.097, -0.102),
                    (x, -0.176, -0.126),
                    (x - 0.018 * side, -0.248 + 0.037 * f, -0.139),
                ],
                [0.018, 0.027, 0.023, 0.02, 0.003],
                rgb(0x39282A if i % 3 else 0x493532),
                5,
                caps=False,
            )

    # Six-panel cap with a curved bill and seams.
    def pt(a, t):
        return (0.099 * cos(t) * sin(a), 0.102 + 0.121 * sin(t), 0.009 + 0.117 * cos(t) * cos(a))

    cap.profile(
        [[pt(i * pi / 12, t) for i in range(24)] for t in [0, 0.09, 0.45, 0.93, 1.28, 1.54]],
        rgb(0x374957),
        smooth=True,
    )
    for i in range(6):
        cap.tube(
            [pt(i * pi / 3, t) for t in [0, 0.09, 0.45, 0.93, 1.28, 1.54]],
            0.0017,
            rgb(0x26343C),
            4,
            caps=False,
        )
    cap.tube([(0, 0.219, 0.009), (0, 0.229, 0.009)], 0.009, rgb(0x293D48), 8)
    for i in range(16):

        def edge(n, out):
            a = (n - 8) * 0.13
            return (
                0.097 * sin(a),
                0.096 + 0.011 * cos(a) - out * 0.017 * cos(a),
                0.006 + (0.116 + out * 0.078) * cos(a),
            )

        cap.quad(edge(i, 0), edge(i, 1), edge(i + 1, 1), edge(i + 1, 0), rgb(0x334451))
    cap.box((0, 0.144, 0.123), (0.035, 0.018, 0.004), rgb(0xCBB489))
    # Headset with a padded headband and metal adjusters.
    cans.tube(
        [(0.114 * cos(i * pi / 18), 0.072 + 0.16 * sin(i * pi / 18), -0.004) for i in range(19)],
        0.009,
        rgb(0x292B30),
        7,
    )
    for s in [-1, 1]:
        for a, b, r, color in [
            (0.074, 0.104, 0.052, 0x292B30),
            (0.103, 0.124, 0.046, 0xC5B395),
            (0.124, 0.129, 0.026, 0x716A5D),
        ]:
            cans.tube([(a * s, 0.043, 0.009), (b * s, 0.043, 0.009)], r, rgb(color), 16)
    # A draped knitted collar with a short overlapping end.
    for idx in range(3):
        scarf.tube(
            [
                (
                    0.104 * sin(i * pi / 10),
                    -0.063 - 0.018 * idx - 0.019 * cos(i * pi / 10),
                    0.009 + 0.09 * cos(i * pi / 10),
                )
                for i in range(21)
            ],
            0.018,
            rgb([0xA5583A, 0x974829, 0xB8633D][idx]),
            6,
            caps=False,
        )
    scarf.profile(
        [
            [
                (x + dx, y, z + dz)
                for dx, dz in [(-0.035, 0.01), (-0.035, -0.01), (0.035, -0.01), (0.035, 0.01)]
            ]
            for x, y, z in [
                (0.047, -0.093, 0.091),
                (0.061, -0.137, 0.139),
                (0.05, -0.23, 0.176),
                (0.064, -0.268, 0.174),
            ]
        ],
        rgb(0x9A5138),
    )
    kit.finish(palette)
    for i, obj in enumerate(kit.collection.objects):
        obj.location = (-19 + i * 0.46, 10, 1.26)
