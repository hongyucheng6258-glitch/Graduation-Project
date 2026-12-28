"""Small study props. Local origins match Chest, Head and the seated reader's hand pivot."""

from math import cos, sin, tau
from random import Random

from meshkit import Asset, rgb


def belongings(palette):
    kit = Asset("study-kit")
    cloth, trim = kit["Canvas"], kit["Harness"]
    piping, leather, buckle = rgb(0x433832), rgb(0x744932), rgb(0xCCA56B)

    def bag(form, x, z, rows, tint):
        # Rounded gussets, a soft crown, a gently gathered lower seam.
        rings = []
        for j, (y, w, d) in enumerate(rows):
            row = []
            for i in range(20):
                a = tau * i / 20
                u, v = sin(a), cos(a)
                dx, dz = (abs(u) ** 0.49) * (1 if u > 0 else -1), (abs(v) ** 0.45) * (1 if v > 0 else -1)
                row.append(
                    (x + w * dx, y + 0.0024 * sin(3 * a + 1.2 * j), z + d * dz * (1 + 0.035 * sin(5 * a + j)))
                )
            rings.append(row)

        def color(j, k):
            return tuple(
                c * (0.48 if j == 0 else 0.77 if j == 1 else 0.92 + 0.08 * cos(3 * k + j)) for c in tint
            )

        form.profile(rings, color, smooth=True)
        return rings

    bag(
        cloth,
        0,
        -0.174,
        [
            (-0.23, 0.121, 0.063),
            (-0.219, 0.148, 0.084),
            (-0.123, 0.156, 0.092),
            (0.041, 0.151, 0.084),
            (0.106, 0.142, 0.076),
            (0.143, 0.113, 0.062),
            (0.157, 0.072, 0.045),
        ],
        (1, 1, 1),
    )
    pocket = bag(
        cloth,
        0,
        -0.266,
        [
            (-0.202, 0.099, 0.017),
            (-0.183, 0.125, 0.031),
            (-0.122, 0.13, 0.033),
            (-0.073, 0.128, 0.027),
            (-0.062, 0.116, 0.018),
        ],
        (0.93, 0.92, 0.9),
    )
    for ring in [pocket[0], pocket[-2]]:
        trim.tube(ring + [ring[0]], 0.0023, piping, 4, caps=False)
    trim.tube(
        [
            (-0.156, -0.171, -0.208),
            (-0.151, 0.045, -0.21),
            (-0.138, 0.113, -0.204),
            (-0.085, 0.157, -0.196),
            (0, 0.166, -0.196),
            (0.089, 0.154, -0.196),
            (0.137, 0.111, -0.207),
            (0.149, 0.05, -0.208),
            (0.157, -0.168, -0.208),
        ],
        0.004,
        piping,
        5,
    )
    trim.tube(
        [
            (-0.042, 0.124, -0.159),
            (-0.038, 0.185, -0.152),
            (0, 0.197, -0.15),
            (0.038, 0.186, -0.15),
            (0.042, 0.121, -0.159),
        ],
        0.009,
        piping,
        6,
    )
    trim.box((0, -0.093, -0.298), (0.22, 0.005, 0.004), piping)
    trim.box((-0.084, -0.108, -0.302), (0.007, 0.026, 0.003), buckle)
    trim.box((0, 0.037, -0.26), (0.049, 0.037, 0.007), leather)
    trim.box((0, 0.037, -0.265), (0.032, 0.012, 0.003), buckle)
    for side in [-1, 1]:
        bag(
            cloth,
            0.155 * side,
            -0.173,
            [(-0.196, 0.016, 0.046), (-0.176, 0.029, 0.059), (-0.073, 0.03, 0.061), (-0.066, 0.029, 0.06)],
            (0.84, 0.82, 0.8),
        )
        strap = [
            (side * x, y, z)
            for x, y, z in [
                (0.09, 0.1, -0.143),
                (0.114, 0.175, -0.09),
                (0.127, 0.192, -0.016),
                (0.129, 0.174, 0.063),
                (0.134, 0.114, 0.116),
                (0.142, 0.039, 0.139),
                (0.151, -0.081, 0.117),
            ]
        ]
        trim.tube(strap, 0.019, piping, 6)
        trim.tube([strap[-1], (0.162 * side, -0.169, 0.07), (0.16 * side, -0.199, -0.145)], 0.009, piping, 5)
        trim.box((side * 0.148, -0.086, 0.12), (0.035, 0.024, 0.014), buckle)
        trim.box((side * 0.139, 0.091, -0.214), (0.009, 0.034, 0.008), leather)
    trim.tube(
        [(0.158, -0.087, -0.175), (0.158, -0.017, -0.175), (0.158, -0.007, -0.175)],
        [0.034, 0.034, 0.025],
        rgb(0x648281),
        10,
    )
    trim.tube([(0.158, -0.009, -0.175), (0.158, 0.014, -0.175)], 0.026, buckle, 10)

    # Thin tortoiseshell frames; lens surfaces are omitted to avoid alpha sorting with hair.
    rim = kit["Frames"]
    for side in [-1, 1]:
        lens = []
        for i in range(25):
            a = tau * i / 24
            x = 0.033 + cos(a) * 0.026
            lens.append((x * side, 0.065 + 0.020 * sin(a), 0.120 - 0.008 * (x / 0.065) ** 2))
        rim.tube(lens, 0.00173, rgb(0x382C26), 5, caps=False)
        rim.tube(
            [
                (0.058 * side, 0.071, 0.112),
                (0.08 * side, 0.074, 0.083),
                (0.082 * side, 0.065, -0.004),
                (0.082 * side, 0.04, -0.017),
            ],
            0.0022,
            piping,
            5,
        )
        rim.box((0.06 * side, 0.072, 0.113), (0.006, 0.004, 0.005), buckle)
    rim.tube([(-0.008, 0.069, 0.119), (0, 0.073, 0.121), (0.008, 0.069, 0.119)], 0.0022, piping, 5)
    # The pages roll away from the binding. Ink follows the page rather than a flat plane.
    book = kit["Volume"]
    rng = Random(27)
    for side in [-1, 1]:

        def point(t, z, h=0):
            return (0.169 * side * t, 0.012 + 0.021 * t + 0.014 * sin(t * 2.96) + h, z)

        cover = rgb(0x295C55)
        for i in range(6):
            a, b = i / 6, (i + 1) / 6
            if side < 0:
                a, b = b, a
            for h, depth, tint in [(0, 0.112, rgb(0xF7E7C4)), (-0.022, 0.12, cover)]:
                book.quad(
                    point(a, depth, h), point(b, depth, h), point(b, -depth, h), point(a, -depth, h), tint
                )
            for z in [-0.112, 0.112]:
                book.quad(point(a, z), point(b, z), point(b, z, -0.021), point(a, z, -0.021), rgb(0xCAB999))
            for line in range(18):
                if not i or (i == 5 and line % 6 == 5):
                    continue
                z = 0.097 - line * 0.0113
                book.quad(
                    point(a, z, 0.0006),
                    point(b, z, 0.0006),
                    point(b, z - 0.0026, 0.0006),
                    point(a, z - 0.0026, 0.0006),
                    rgb(rng.choice([0x696761, 0x928B75])),
                )
        book.quad(
            point(1, 0.113),
            point(1, -0.113),
            point(1, -0.113, -0.022),
            point(1, 0.113, -0.022),
            rgb(0xD1C9AD),
        )
    book.tube([(0, 0, -0.12), (0, 0, 0.12)], 0.011, rgb(0x244A48), 8)
    kit.finish(palette)
    # Stage the kit on the seat in Blender. Three.js reattaches each mesh at its local pivot.
    for part in kit.collection.objects:
        pos = {"Frames": (-1.725, -3.683, 0.58), "Volume": (-1.725, -3.683, 0.617)}.get(
            part.active_material.name
        )
        part.location = pos or (-1.31, -4.12, 0.814)
