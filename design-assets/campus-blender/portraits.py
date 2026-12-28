"""Campus portraits. Model in metres relative to the Head joint. Forward is +Z."""

from math import cos, sin, pi, tau, sqrt, exp
from random import Random
from meshkit import V, rgb


def tone(c, k):
    return tuple(min(1, x * k) for x in c)


def oval(m, center, radii, tint, n=9, rows=6):
    x, y, z = center
    a, b, c = radii
    m.profile(
        [
            [
                (x + a * sin(tau * i / n) * cos(t), y + b * sin(t), z + c * cos(tau * i / n) * cos(t))
                for i in range(n)
            ]
            for t in [-1.513 + 3.026 * j / rows for j in range(rows + 1)]
        ],
        tint,
        smooth=True,
    )


def face(m, kind):
    man = kind == "student"
    soft = kind == "cream"
    skin = rgb(0xDDA384 if man else 0xF1C1A0 if soft else 0xE6AF91)
    dark = rgb(0x342126)
    # y, half-width, anterior depth and occipital depth. Add facial relief below.
    sections = [
        (-0.047, 0.009, 0.070, 0.051),
        (-0.042, 0.024, 0.086, 0.023),
        (-0.030, 0.043, 0.094, -0.012),
        (-0.016, 0.054, 0.096, -0.041),
        (0.002, 0.062, 0.099, -0.062),
        (0.024, 0.069, 0.101, -0.079),
        (0.046, 0.074, 0.103, -0.086),
        (0.064, 0.074, 0.102, -0.089),
        (0.083, 0.075, 0.104, -0.09),
        (0.103, 0.076, 0.102, -0.089),
        (0.13, 0.072, 0.095, -0.08),
        (0.151, 0.061, 0.081, -0.065),
        (0.166, 0.042, 0.059, -0.046),
        (0.176, 0.015, 0.028, -0.012),
    ]

    def contour(y):
        for a, b in zip(sections, sections[1:]):
            if y <= b[0]:
                t = max(0, (y - a[0]) / (b[0] - a[0]))
                r, f, rear = (l + (h - l) * t for l, h in zip(a[1:], b[1:]))
                jaw = max(0, min(1, (0.04 - y) / 0.06))
                return r * (1 + 0.037 * soft + 0.055 * man + 0.084 * man * jaw), f, rear
        return sections[-1][1:]

    def relief(x, y):
        def g(a, b, w, h):
            return exp(-(((x - a) / w) ** 2) - ((y - b) / h) ** 2)

        return (
            0.012 * g(0, 0.057, 0.009, 0.036)
            + 0.020 * g(0, 0.030, 0.010, 0.011)
            + 0.007 * g(0.011, 0.027, 0.006, 0.006)
            - 0.005 * g(0.031, 0.065, 0.019, 0.011)
            + 0.004 * g(0.03, 0.081, 0.023, 0.01)
            + 0.006 * g(0.038, 0.043, 0.022, 0.017)
            + 0.003 * g(0, -0.026, 0.018, 0.01)
            + 0.002 * g(0, 0.002, 0.023, 0.012)
        )

    def front(x, y):
        w, f, b = contour(y)
        return f * sqrt(max(0.001, 1 - (x / w) ** 2)) + relief(abs(x), y)

    m.section = 1
    levels = sorted(set([r[0] for r in sections] + [0.004 * i for i in range(-8, 26)]))
    # More rings and longitudes on the front of the face than on the back.
    angles = [i * pi / 48 for i in range(-18, 19)] + [pi * (0.375 + 1.25 * i / 14) for i in range(1, 14)]
    rings = []
    for y in levels:
        row = []
        w, fore, rear = contour(y)
        for a in angles:
            x = w * sin(a)
            front_side = cos(a) > 0
            z = front(x, y) if front_side else -rear * cos(a)
            t = abs(x)
            shadow = 1 - 0.21 * max(0, (0.013 - y) / 0.06) - 0.22 * max(0, 1 - cos(a))
            cheek = exp(-(((t - 0.041) / 0.019) ** 2) - ((y - 0.039) / 0.014) ** 2)
            hollow = exp(-(((t - 0.03) / 0.02) ** 2) - ((y - 0.070) / 0.011) ** 2)
            color = tone(
                (skin[0], skin[1] * (1 - 0.14 * cheek), skin[2] * (1 - 0.12 * cheek)), shadow - 0.3 * hollow
            )
            row.append(m.vertex((x, y, z), (0, 0), color))
        if rings:
            for i in range(len(row)):
                m.face((rings[-1][i - 1], rings[-1][i], row[i], row[i - 1]), True)
        rings.append(row)
    m.face(list(reversed(rings[0])))
    m.face(rings[-1])
    # Nose wings and ears.
    for side in [-1, 1]:
        oval(m, (side * 0.073, 0.045, 0.004), (0.010, 0.024, 0.013), tone(skin, 0.9))
        oval(m, (side * 0.080, 0.046, 0.008), (0.003, 0.015, 0.008), tone(skin, 0.63), 7, 4)
        if not man:
            oval(m, (side * 0.079, 0.024, 0.012), (0.003, 0.0036, 0.003), rgb(0xF5E2BA), 7, 4)
        oval(m, (side * 0.009, 0.023, 0.1105), (0.0031, 0.0011, 0.0017), rgb(0x7B4134), 7, 4)
    m.section = 0
    # The eye is a curved almond patch. V encodes how far the lid travels during a blink.
    for side in [-1, 1]:
        iris = rgb(0x462B20 if not soft else 0x5B3824)

        def eye(u, v, offset=0):
            x = side * (0.031 + 0.014 * u)
            arc = max(0, 1 - u * u) ** 0.79
            y = 0.063 + 0.0018 * u + arc * (v * 0.0098 - 0.0037)
            z = front(x, y) + 0.0018 + 0.0026 * arc * sin(pi * v) + offset
            return (x, y, z), arc * v * 0.0098

        m.section = 5
        rows = []
        for k in range(8):
            v = k / 7
            row = []
            for i in range(19):
                u = i / 9 - 1
                p, blink = eye(u, v)
                d = sqrt((u * 0.014 - 0.00074) ** 2 + (v * 0.0098 - 0.004) ** 2)
                color = rgb(0x1D1417) if d < 0.0032 else iris if d < 0.0059 else rgb(0xF7E7DB)
                if i == 9 + side and k == 4:
                    color = rgb(0xFFF9EC)
                row.append(m.vertex(p, (0, blink), tone(color, 0.76 + 0.23 * sin(pi * v))))
            if rows:
                for i in range(18):
                    face = (rows[-1][i], rows[-1][i + 1], row[i + 1], row[i])
                    m.face(face if side > 0 else face[::-1], True)
            rows.append(row)
        for lid in [0, 1]:
            prev = None
            for i in range(15):
                u = i / 7 - 1
                p, blink = eye(u, lid, 0.0009)
                w = (0.00137 if lid else 0.00058) * (1 - 0.8 * u * u)
                c = dark if lid else rgb(0x8F5445)
                row = [m.vertex((p[0], p[1] + h, p[2]), (0, blink), c) for h in [-w * 0.27, w]]
                if prev:
                    quad = (prev[0], row[0], row[1], prev[1])
                    m.face(quad if side > 0 else quad[::-1], True)
                prev = row
        m.section = 0
        for brow in [True, False]:
            path = []
            for j in range(9):
                t = j / 8
                x = side * ((0.013 + 0.043 * t) if brow else (0.019 + 0.025 * t))
                y = (
                    (0.080 + 0.005 * sin(t * 3.26) - 0.001 * t)
                    if brow
                    else (0.066 + 0.005 * sin(t * 3) + 0.002 * t)
                )
                path.append((x, y, front(x, y) + 0.0012))
            w = (0.00285 if man else 0.002) if brow else 0.00046
            m.tube(
                path, [w * (1 - 0.94 * (j / 8) ** 2) for j in range(9)], dark if brow else tone(skin, 0.55), 5
            )
    for part in [1, -1, 0]:
        path = []
        radii = []
        for i in range(15):
            u = i / 7 - 1
            x = 0.021 * u
            y = 0.002 + (0.004 if soft else 0.0032) * u * u + 0.001 * abs(sin(pi * u))
            y += part * 0.0019 * (1 - u * u)
            path.append((x, y, front(x, y) + (0.0027 if part else 0.004)))
            radii.append(0.00018 + (1 - u * u) * (0.0023 if part else 0.00052))
        c = 0x71332D if not part else (0xAF6055 if part == 1 else 0xCD7967)
        m.tube(path, radii, rgb(c), 6)
    hair(m, kind)


def hair(m, kind):
    man = kind == "student"
    soft = kind == "cream"
    m.section = 6
    rng = Random(47 if man else 235)

    # The hairline rises over the temples. Higher layers flow away from a side part.
    def scalp(a, t, puff=0):
        base = (
            0.058
            + 0.051 * max(0, cos(a)) ** 0.54
            + 0.011 * cos(a * 2)
            - 0.090 * max(0, -cos(a))
            + 0.007 * sin(4 * a)
        )
        theta = t * 1.545
        r = cos(theta)
        return V(
            (
                (0.087 + puff + 0.01 * max(0, -cos(a))) * r * sin(a),
                base + (0.193 + puff - base) * sin(theta),
                0.007 + (puff + 0.104 + 0.023 * max(0, -cos(a))) * r * cos(a),
            )
        )

    colors = (
        [0x2E2221, 0x342522, 0x231C1D, 0x453331, 0x241C1B]
        if not man
        else [0x1F1E21, 0x251F1D, 0x282426, 0x342A27]
    )
    m.profile(
        [[scalp(tau * i / 34, j / 7) for i in range(34)] for j in range(8)], rgb(colors[0]), smooth=True
    )
    # A second shell below the part closes gaps where the cranium meets the nape.
    oval(m, (0, 0.087, -0.039), (0.081, 0.095, 0.072), rgb(colors[0]), 19, 10)
    for j in range(56):
        a = j * tau / 56
        shade = rgb(rng.choice(colors))
        w = rng.uniform(0.004, 0.010)
        end = scalp(a, 0)
        if man:
            end.y -= rng.uniform(0.006, 0.019) + 0.012 * max(0, cos(a)) * (1 + 0.78 * sin(a * 4.2))
            end.x -= 0.014 * max(0, cos(a)) + 0.004 * sin(5 * a)
            end.z += 0.004 * max(0, cos(a))
        path = [
            scalp(a + 0.54 * (k / 6) ** 1.9, k / 6, 0.003 + rng.random() * 0.003) for k in range(6, 0, -1)
        ]
        path.append(end)
        if man:
            mid = path[-2].lerp(end, 0.48)
            mid.z += 0.006 * max(0, cos(a))
            mid.x += 0.006 * cos(a)
            path.insert(-1, mid)
            m.tube(path, [0.005, w, w * 1.12, w, w * 0.92, w * 1.12, w * 0.87, 0.0008], shade, 5, caps=False)
        else:
            m.tube(path, [0.004, w, w * 1.12, w, w * 0.84, w * 0.67, 0.00038], shade, 4, caps=False)
    # Sweep locks from a part rather than cutting a horizontal fringe.
    if not soft:
        for s in [-1, 1]:
            for i in range(13):
                t = i / 12
                w = 0.0062 + 0.003 * cos(3 * t)
                end_y = (0.089 if man else 0.065) + 0.031 * t + 0.006 * sin(4 * i)
                x0 = -0.029 + t * 0.008
                xend = (0.052 + 0.032 * (1 - t)) * s if not man else (0.068 - 0.043 * t) * s
                pts = [
                    (x0, 0.164 + 0.015 * t, 0.074),
                    (0.025 * s, 0.155 + t * 0.015, 0.088),
                    ((0.066 - 0.022 * t) * s, 0.132 + t * 0.008, 0.081 + t * 0.02),
                    (xend * 0.98, (0.128 + end_y) / 2, 0.108 - 0.029 * (1 - t)),
                    (xend, end_y, 0.112 - 0.045 * (1 - t)),
                ]
                if man:
                    u = 1 - t
                    x = (0.019 + 0.054 * u) * s
                    pts = [
                        (0.035, 0.169, 0.073),
                        (0.051 * s, 0.164 - 0.024 * u, 0.092 - 0.018 * u),
                        (x + 0.006, 0.138 - 0.025 * u, 0.109 - 0.036 * u * u),
                        (x - 0.001, 0.112 - 0.015 * u, 0.119 - 0.047 * u * u),
                        (x - 0.014, 0.092 + 0.013 * t + 0.01 * sin(i * 1.92 + s), 0.117 - 0.047 * u * u),
                    ]
                elif s < 0:
                    pts[1] = (-0.052, 0.152 + t * 0.014, 0.07)
                m.tube(pts, [0.005, w * 1.2, w, w * 0.61, 0.0004], rgb(rng.choice(colors)), 5, caps=False)
    if soft:
        oval(m, (0.008, 0.162, -0.078), (0.05, 0.044, 0.051), rgb(0x352424), 14, 9)
        for i in range(14):
            a = i * tau / 14
            path = [
                (
                    0.007 + 0.047 * sin(t * 0.44) * cos(a + t * 0.127),
                    0.159 + 0.045 * cos(t * 0.44),
                    -0.078 + 0.049 * sin(t * 0.44) * sin(a + t * 0.127),
                )
                for t in range(8)
            ]
            m.tube(path, 0.004, rgb(rng.choice(colors)), 4, caps=False)
    if not man:
        for s in [-1, 1]:
            for i in range(21 if not soft else 4):
                a = s * (0.98 + i * 0.106)
                drift = rng.uniform(-0.014, 0.016)
                top = scalp(a, 0.22, 0.006)
                p = scalp(a, 0, 0.004)
                if soft:
                    end = p + V((drift, -0.092 + rng.random() * 0.04, -0.012))
                    m.tube(
                        [top, p, p.lerp(end, 0.52) + V((s * 0.006, 0, 0)), end],
                        [0.004, 0.003, 0.0017, 0.0003],
                        rgb(rng.choice(colors)),
                        4,
                        caps=False,
                    )
                else:
                    end = V(
                        (p.x * 1.015 + drift, -0.124 + drift * 2.6, p.z * 1.12 - 0.03 + 0.027 * cos(a * 4))
                    )
                    m.tube(
                        [
                            top,
                            p,
                            p.lerp(end, 0.4) + V((s * 0.009, 0, -0.01)),
                            p.lerp(end, 0.8) + V((s * 0.005, 0, 0.007)),
                            end,
                        ],
                        [0.008, 0.013, 0.012, 0.008, 0.001],
                        rgb(rng.choice(colors)),
                        5,
                        caps=False,
                    )
    m.section = 0
