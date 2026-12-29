"""Facial surfaces around the head joint. Dimensions in millimetres, +Z toward the viewer."""

from math import sin, cos, exp, pi, sqrt
from random import Random
from meshkit import V, rgb
from portraits import tone, oval


def mm(p):
    return V(p) * 0.001


def blend(a, b, f):
    return tuple(x + (y - x) * f for x, y in zip(a, b))


def clamp(x):
    return max(0, min(1, x))


def gauss(x, y, w, h):
    return exp(-((x / w) ** 2) - (y / h) ** 2)


def spline(rows, y):
    # Cubic interpolation with a nonuniform spacing between anatomical landmarks.
    for i in range(len(rows) - 1):
        a, b = rows[i : i + 2]
        if y <= b[0]:
            l = rows[max(0, i - 1)]
            r = rows[min(len(rows) - 1, i + 2)]
            span = b[0] - a[0]
            t = clamp((y - a[0]) / span)
            s = 1 - t
            return tuple(
                (
                    s * s * (1 + 2 * t) * a[j]
                    + t * t * (1 + 2 * s) * b[j]
                    + s * t * span * (s * (b[j] - l[j]) / (b[0] - l[0]) - t * (r[j] - a[j]) / (r[0] - a[0]))
                )
                for j in range(1, len(a))
            )
    return rows[-1][1:]


def strip(m, a, b, reverse=False):
    for i in range(1, len(b)):
        f = (a[i - 1], a[i], b[i], b[i - 1])
        m.face(f[::-1] if reverse else f, True)


def model_face(m, kind):
    male = kind == "student"
    soft = kind == "cream"
    skin = rgb(0xE5AB8A if male else 0xF3BE99 if soft else 0xEDB18D)
    rng = Random(472)
    # height, lateral radius, front, back. The jaw tapers behind the chin.
    sections = [
        (-46, 7, 69, 54),
        (-43, 19, 81, 36),
        (-37, 31, 89, 8),
        (-28, 42, 92, -16),
        (-18, 49, 92, -30),
        (-10, 56, 94, -41),
        (0, 60, 96, -53),
        (14, 64, 96, -68),
        (29, 68, 97, -78),
        (45, 72, 99, -84),
        (59, 73, 97, -89),
        (70, 73, 98, -93),
        (83, 72.5, 100, -94),
        (95, 73, 101, -93),
        (115, 73, 99, -90),
        (132, 70, 94, -83),
        (151, 61, 80, -67),
        (168, 42, 54, -43),
        (178, 13, 26, -15),
    ]

    def section(y):
        r, f, b = spline(sections, y)
        jaw = clamp((42 - y) / 60)
        return (r * (1 + 0.031 * soft + 0.042 * male + (0.071 * male + 0.035 * soft) * jaw), f, b)

    def relief(x, y):
        def g(cx, cy, w, h):
            return gauss(x - cx, y - cy, w, h)

        # Orbital rim, zygoma, canthus, nasolabial plane and chin.
        z = 3.9 * g(29, 80, 24, 8) - 6.2 * g(31, 65, 19, 10) - 1.9 * g(14, 67, 6, 10)
        z += 5 * g(43, 42, 20, 16) + 2 * g(29, 54, 15, 4.7) - 2.3 * g(51, 16, 20, 14)
        z -= 1.6 * g(20 - y * 0.39, 10, 4.2, 13) + 0.66 * g(0, 14, 2.7, 6)
        z += 1.65 * g(6, 12, 6, 10) + 3.7 * g(0, -27, 22, 11) - 1.8 * g(1, -12, 17, 4)
        # Nasal bridge, alae, columella and subtalar hollow.
        z += (9.9 + male * 2.1) * g(0, 50, 8.7, 27) + 15.7 * g(0, 32, 11.2, 10) + 9 * g(11, 28, 5.7, 6.2)
        z += 3.7 * g(0, 24, 3.6, 4.3) - 3.3 * g(7, 24, 3.7, 2.2) - 1.7 * g(16, 28, 2.3, 6)
        return z + 3.8 * g(0, 0, 24, 11) + 1.4 * g(6, 16, 5, 6)

    def front(x, y):
        r, f, b = section(y)
        t = min(1, abs(x) / r)
        # Flatter front plane than an ellipse, with a continuous turn at the temples.
        return f * (1 - t**2.42) ** 0.51 + relief(abs(x), y)

    m.section = 1
    levels = sorted(
        set(
            [s[0] for s in sections]
            + list(range(-38, 106, 3))
            + list(range(21, 37, 2))
            + [52, 55, 57, 62, 67, 72, 74]
        )
    )
    angles = [i * pi / 82 for i in range(-31, 32)] + [
        pi * (31 / 82 + (2 - 62 / 82) * j / 21) for j in range(1, 21)
    ]
    prev = None
    for y in levels:
        row = []
        r, f, rear = section(y)
        for a in angles:
            x = r * sin(a)
            z = front(x, y) if cos(a) > 0 else -rear * cos(a)
            t = abs(x)

            def g(cx, cy, w, h):
                return gauss(t - cx, y - cy, w, h) * clamp(cos(a) * 3)

            light = 0.985 - 0.17 * (1 - cos(a)) - 0.24 * clamp((-y - 12) / 40)
            light -= (
                0.27 * g(30, 66, 21, 10)
                + 0.15 * g(25, 54, 17, 3.7)
                + 0.18 * g(13, 27, 5, 5)
                + 0.38 * g(3, 22, 16, 4.1)
            )
            light -= 0.21 * g(23, 1, 3, 3) + 0.14 * g(0, -10, 19, 4) + 0.13 * g(17, 37, 4, 14)
            light += 0.095 * g(24, 44, 16, 8) + 0.065 * g(0, 36, 4, 19)
            light -= 0.26 * clamp((y - 96) / 20) + 0.11 * g(60, 66, 12, 39)
            light -= 0.095 * g(31, 46, 21, 6) + 0.21 * g(23, 1, 4, 3)
            light += 0.03 * sin(x * 1.9 + y * 3.5) * g(36, 35, 28, 19)
            c = blend(
                skin,
                rgb(0xCD6352),
                0.22 * g(44, 39, 23, 14) + 0.14 * g(0, 31, 17, 8) + 0.19 * g(25, 70, 27, 9),
            )
            if male:
                c = blend(c, rgb(0x785747), 0.135 * clamp((17 - y) / 22))
            row.append(m.vertex(mm((x, y, z)), (0, 0), tone(c, light)))
        if prev:
            strip(m, prev + prev[:1], row + row[:1])
        else:
            m.face(row[::-1])
        prev = row
    m.face(prev)
    # Ears, inner cartilage, antihelix and small jewellery.
    for s in [-1, 1]:
        oval(m, mm((s * 73, 46, 1)), mm((9, 26, 13)), tone(skin, 0.88), 12, 8)
        oval(m, mm((s * 80, 47, 4)), mm((2.6, 16, 8)), tone(skin, 0.48), 9, 6)
        m.tube(
            [
                mm((s * (79 + 2 * sin(j * 0.39)), 47 + 21 * cos(j * 0.35), -1 + 10 * sin(j * 0.35)))
                for j in range(16)
            ],
            0.0024,
            tone(skin, 0.98),
            6,
        )
        if not male:
            m.section = 0
            oval(m, mm((s * 79, 25, 9)), mm((3, 3, 3)), rgb(0xFADF9E), 8, 5)
        m.section = 0
        path = [
            mm((s * x, y, front(x, y) + 0.83))
            for x, y in [(4, 23.1), (6, 24), (8, 24.8), (10, 25), (12, 24)]
        ]
        m.tube(path, [0.0003, 0.00088, 0.00124, 0.001, 0.00022], rgb(0x713A30), 6)
        eyes(m, s, front, skin, male, soft, rng)
    lips(m, front, skin, male, soft)


def eyes(m, s, front, skin, male, soft, rng):
    # Corneal bulge, upper/lower lid margins and a closed pose share an aperture.
    center = 31.5 if not soft else 32
    radius = 14.45 if male else 14.9

    def edge(t):
        x = center + radius * t
        arc = max(0, 1 - t * t) ** 0.76
        lower = 62 + 1.38 * t - 3.71 * arc
        upper = 62 + 1.38 * t + arc * ((5.6 if male else 6.45) - 1.06 * t)
        return x, lower, upper, arc

    def surface(x, y):
        return front(x, y) + 1.13 + 4.21 * gauss(x - center, y - 64, 12.5, 7)

    iris = rgb(0x563321 if not soft else 0x71422C)
    m.section = 5
    prev = None
    for j in range(11):
        v = j / 10
        row = []
        for i in range(29):
            t = i / 14 - 1
            x, lo, hi, arc = edge(t)
            y = lo + (hi - lo) * v
            z = surface(x, y)
            dx = x - center + 0.65
            dy = y - 62.8
            d = sqrt(dx * dx + dy * dy)
            tint = rgb(0x24181B) if d < 2.8 else iris if d < 5.95 else rgb(0xECE0D6)
            if (dx * s - 1.67) ** 2 + (dy - 1.6) ** 2 < 0.95:
                tint = rgb(0xFFFFFF)
            a = m.vertex(
                mm((x * s, y, z)), (0.5 + s * dx / 36, 0.5 + dy / 36), tone(tint, 0.66 + 0.3 * sin(pi * v))
            )
            # Shrink the opening behind the top lid without scaling the iris texture.
            m.delta("Blink", a, (0, (lo - y) * 0.99, -0.95 * arc))
            row.append(a)
        if prev:
            strip(m, prev, row, s < 0)
        prev = row
    for top in [True, False]:
        m.section = 1
        prev = None
        for j, (width, bump, tone_k) in enumerate(
            (
                [
                    (0, 0.48, 0.62),
                    (1, 1.1, 0.84),
                    (2.4, 1.35, 0.94),
                    (4.3, 0.58, 0.72),
                    (6, 0.51, 0.86),
                    (10, -0.6, 0.99),
                ]
                if top
                else [(0, 0.26, 0.79), (1.1, 0.77, 0.98), (2.65, 0.38, 0.94), (4.7, -0.58, 0.85)]
            )
        ):
            row = []
            for i in range(29):
                t = i / 14 - 1
                x, lo, hi, arc = edge(t)
                x += t * width * 0.57
                y = (hi if top else lo) + (1 if top else -1) * width * (0.5 + 0.5 * arc)
                z = (
                    front(x, y)
                    + (surface(x, y) - front(x, y)) * max(0, 1 - width / (9 if top else 4.5))
                    + bump
                )
                index = m.vertex(mm((x * s, y, z)), (0, 0), tone(skin, tone_k))
                if top:
                    f = max(0, 1 - width / 9)
                    m.delta("Blink", index, (0, (lo - hi) * f, (surface(x, lo) - surface(x, hi) + 0.8) * f))
                row.append(index)
            if prev:
                strip(m, prev, row, (s < 0) == top)
            prev = row
        # Lashes taper into the corners, upper lashes travel with the lid.
        m.section = 0
        prev = None
        for j in range(3):
            row = []
            for i in range(29):
                t = i / 14 - 1
                x, lo, hi, arc = edge(t)
                y = hi if top else lo
                w = (1.48 if top else -0.59) * (0.18 + 0.82 * arc) * (1 + 0.3 * t)
                index = m.vertex(
                    mm((s * x, y + w * (j / 2 - 0.27), surface(x, y) + 0.83 + j * 0.54)),
                    (0, 0),
                    rgb(0x301E1E if top else 0x915C48),
                )
                if top:
                    m.delta("Blink", index, (0, lo - hi, surface(x, lo) - surface(x, hi) + 0.65))
                row.append(index)
            if prev:
                strip(m, prev, row, (s < 0) == top)
            prev = row
    # Individual cilia follow the same blink as the lid edge. The inside
    # corner stays pink and the lash tips grow longer towards the temple.
    for i in range(24):
        t = -0.79 + i * 0.074 + rng.uniform(-0.014, 0.014)
        x, lo, hi, arc = edge(t)
        y, z = hi + 0.46, surface(x, hi) + 1.01
        height = rng.uniform(1.1, 1.9) * (1.6 - male * 0.51) * (0.93 + t * 0.28)
        base = len(m.verts)
        m.tube(
            [mm((s * (x + j * (0.38 + t * 0.75)), y + height * j * j / 4, z + j * 1.38)) for j in range(3)],
            [0.00025, 0.00017, 0.00004],
            rgb(0x382524),
            3,
            caps=False,
        )
        for index in range(base, len(m.verts)):
            m.delta("Blink", index, (0, lo - hi - 0.29 * height, surface(x, lo) - surface(x, hi) + 0.6))
    # Eyebrows laid down in the direction of hair growth.
    m.section = 0
    for i in range(31):
        a = i / 30
        x = 10.5 + 44 * a
        y = 79.9 + 4.8 * sin(a * 3.35) - 0.65 * a + (0.9 if soft else 0)
        h = (6.15 if male else 4.6) * (1 - a**3 * 0.91)
        y += rng.uniform(-0.76, 0.53)
        pts = []
        for j in range(3):
            u = j * 0.5
            xx = x + (2.5 + 5.7 * a) * u
            yy = y + (u - 0.5) * h - 3.05 * a * a * u
            pts.append(mm((s * xx, yy, front(xx, yy) + 1.07)))
        m.tube(
            pts,
            [0.00048, 0.00121 if male else 0.00096, 0.00016],
            rgb(rng.choice([0x402723, 0x301F1B, 0x634131])),
            4,
            caps=False,
        )


def lips(m, front, skin, male, soft):
    # Two curved vermilion surfaces, a dark contact line and a Cupid's bow.
    m.section = 7
    for upper in [True, False]:
        prev = None
        for j in range(7):
            v = j / 6
            row = []
            for i in range(33):
                u = i / 16 - 1
                x = u * (24.8 if male else 23.4)
                a = 1 - u * u
                line = (
                    0.24
                    + 1.21 * u * u
                    - 0.32 * exp(-((u / 0.19) ** 2))
                    + 0.43 * exp(-(((abs(u) - 0.21) / 0.17) ** 2))
                )
                w = (
                    (5.5 + 0.54 * exp(-(((abs(u) - 0.25) / 0.13) ** 2)) - 0.74 * exp(-((u / 0.17) ** 2)))
                    if upper
                    else -6.38
                )
                y = line + w * a * v
                z = (
                    front(x, y)
                    + a * (1.38 * (1 - v) + (1.74 if upper else 2.08) * sin(pi * v))
                    - 0.04
                    + 0.4 * a
                )
                color = (
                    rgb(0xA6594B if upper else 0xC87364) if male else rgb(0xBB6056 if upper else 0xDC796A)
                )
                c = blend(color, skin, clamp((v - 0.61) * 2.55))
                if j == 0:
                    c = rgb(0x763633)
                row.append(m.vertex(mm((x, y, z)), (0, 0), c))
            if prev:
                strip(m, prev, row, not upper)
            prev = row
