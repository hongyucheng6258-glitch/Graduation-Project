"""Swept locks with a convex section, a continuous strand coordinate and moving tips."""

from math import cos, sin, tau, pi, exp
from random import Random
from meshkit import V, rgb
from cast_face import mm, strip, clamp
from portraits import tone, oval


def draw_hair(m, kind):
    m.section = 6
    soft = kind == "cream"
    short = kind == "student"
    look = getattr(m, "look", 0)
    rng = Random((117 if short else 256 if soft else 37) + look * 849)
    ran = rng.uniform
    colors = (
        [0x31231F, 0x422E24, 0x50372B, 0x362622, 0x291B19]
        if soft
        else (
            [0x231D20, 0x282127, 0x352728, 0x201C20, 0x493536]
            if not short
            else [0x241F20, 0x302A2A, 0x1F1D21, 0x392C29]
        )
    )

    def point(a, v, extra=0):
        front = max(cos(a), 0)
        back = max(-cos(a), 0)
        # Follow the occipital curve into the nape. A horizontal cut here
        # leaves an overhanging shell and swallows the ears in profile.
        base = 58 + 59 * front**0.66 - 83 * back**1.4 - 11 * abs(sin(a * 2))
        base += 5 * sin(11 * a) - 18 * exp(-(((front - 0.21) / 0.107) ** 2))
        t = min(v, 0.999) * pi * 0.5
        y = base + (191 + extra + 1.7 * sin(14 * a) - base) * sin(t)
        neck = clamp((76 - y) / 115)
        temple = clamp((96 - y) / 54) * (1 - back)
        x = (83 + extra - 9 * temple - 26 * neck**1.7) * sin(a) * cos(t)
        z = 3 + cos(a) * cos(t) * (107 + extra + 10 * back - 50 * neck**1.64)
        return V((x, y, z))

    # A dense inner mass closes the gaps between individual silhouette strands.
    m.profile(
        [[mm(point(tau * i / 48, j / 10)) for i in range(48)] for j in range(11)],
        rgb(colors[0]),
        smooth=True,
    )
    oval(m, mm((0, 89, -31)), mm((72, 93, 70)), rgb(colors[0]), 20, 12)

    def lock(points, width, normal=None, fine=False):
        c = rgb(rng.choice(colors))
        seed = ran(0, 1)
        prev = None
        points = list(map(V, points))
        guides = []
        n = 2 if fine else 4
        for j, p in enumerate(points):
            t = j / (len(points) - 1)
            axis = (points[min(j + 1, len(points) - 1)] - points[max(j - 1, 0)]).normalized()
            out = (p - V((0, 65, 0))).normalized() if normal is None else V(normal).normalized()
            across = axis.cross(out).normalized()
            out = across.cross(axis).normalized()
            row = []
            w = width * (0.69 + 0.46 * sin(t * pi)) * (1 - 0.98 * t**3.7)
            guides.append((p, across, out, w))
            for i in range(n + 1):
                u = i * 2 / n - 1
                pt = p + across * w * u + out * ((1 - u * u) * w * 0.29)
                col = tone(c, (0.73 + 0.37 * (1 - u * u)) * (0.78 + 0.32 * sin(pi * t)))
                index = m.vertex(mm(pt), (i / n, seed * 0.19 + t * 0.79), col)
                # A separate deformation keeps roots fixed during head turns.
                sway = clamp((102 - p.y) / 185) ** 1.4 * t
                if short:
                    sway = t * t * 0.23
                m.delta("Sway", index, ((17 + 4 * sin(12 * seed)) * sway, 1.4 * sway, 5.5 * sway))
                row.append(index)
            if prev:
                strip(m, prev, row)
            prev = row
        if not fine and hasattr(m, "groom"):
            m.groom(guides, c, seed)

    def sweep(path, width, normal=None, steps=9, fine=False):
        a, b, c, d = map(V, path)

        def f(t):
            r = 1 - t
            return a * r**3 + b * 3 * t * r * r + c * 3 * r * t * t + d * t**3

        lock([f(j / steps) for j in range(steps + 1)], width, normal, fine)

    for j in range(74):
        a = tau * (j + 0.31 * ran(-1, 1)) / 74
        puff = ran(2, 7) + (6 if short else 1)
        pts = []
        for k in range(10):
            t = k / 9
            angle = a + (0.82 if soft else 0.16) * sin(pi * t) + 0.36 * (1 - t) ** 2
            p = point(angle, 1 - t, puff * (0.24 + 0.76 * sin(pi * t)))
            if k == 9:
                p.y -= ran(0, 7 if not short else 15)
            pts.append(p)
        lock(pts, ran(5, 11))
    if short:
        # Overlapping shorter guides break up the silhouette at the crown.
        for i in range(46):
            a = 1.02 + 4.24 * i / 45
            offset = ran(-0.084, 0.084)
            pts = [
                point(
                    a + (0.5 + offset) * (1 - j / 8) ** 1.4,
                    0.96 - j / 8 * (0.78 + offset),
                    (6 + 9 * sin(pi * j / 9)),
                )
                for j in range(9)
            ]
            lock(pts, ran(4.5, 8.6))
        # Break up the sharp edges of the hairline around the ear.
        for s in [-1, 1]:
            for j in range(12):
                t = j / 11
                sweep(
                    [
                        (s * 62, 128, 58),
                        (s * 82, 114, 52 - t * 27),
                        (s * 79, 72, 22 + 22 * t),
                        (s * 74, 35 + t * 28 + ran(-6, 4), 22 + t * 21),
                    ],
                    ran(1.8, 4.8),
                    (s, 0, 0.26),
                    7,
                    True,
                )
        # A loose, off-centre part. Inner locks lie close to the brow.
        for s in (-1, 1):
            for j in range(31):
                u = j / 30
                endx = 11 + s * (u * (89 if s < 0 else 66) - 2)
                endy = ran(85, 102) + 9 * sin(9 * u + 0.4) - 22 * u**5
                endz = 117 - 58 * u * u + (5 if s < 0 else 1)
                if look == 1:
                    endx += 8 * ran(-1, 1)
                    endy += 12 * abs(u - 0.45)
                if look == 2:
                    endy += 13 * sin(5 * u + s)
                    endx += 9 * s
                if look == 3:
                    endy += 14
                    endx -= 11
                p = [
                    (14 + ran(-11, 7), 172 + ran(-3, 8), 39 + ran(-10, 9)),
                    (16 + s * (32 + 33 * u), 185 - u * 42, 97 + ran(-9, 5)),
                    (endx + s * ran(7, 18), 128 + ran(-18, 15), endz + 19),
                    (endx, endy, endz),
                ]
                sweep(p, ran(4, 8.8), (s * u, 0.28, 1))
                if j % 2 == 0:
                    p[3] = (endx + ran(-6, 5), endy - ran(5, 16), endz + 2)
                    sweep(p, 1.15, (s * u, 0.25, 1), 8, True)
        return
    if soft and look in (1, 2):
        # Chestnut low tie and a high, curved ponytail.
        root = (3, 136 if look == 1 else 100, -98)
        for i in range(40):
            a = i * tau / 40
            x = sin(a)
            z = cos(a)
            length = (168 if look == 1 else 221) + ran(-22, 19)
            sweep(
                [
                    root,
                    (x * 47, 163, -168 + z * 34),
                    (x * 32 - 11, 38, -136 + z * 27),
                    (x * 26 + 20, root[1] - length, -133 + z * 22),
                ],
                ran(5, 10),
                (x, 0, z),
                11,
            )
    elif soft:
        oval(m, mm((8, 169, -80)), mm((53, 46, 54)), rgb(0x37241C), 18, 10)
        for i in range(38):
            a = tau * i / 38
            points = []
            for j in range(10):
                k = 0.045 + j * 0.327
                phi = a + 0.79 * k
                points.append((9 + 57 * sin(k) * cos(phi), 169 + 49 * cos(k), -80 + 56 * sin(k) * sin(phi)))
            lock(points, ran(4, 9), (cos(a + 1), 0.31, sin(a + 1)))
    # Side-swept fringe, tapering towards the cheek instead of a straight edge.
    for s in (-1, 1):
        for j in range(22):
            u = j / 21
            outer = u * (1 if s > 0 else 0.77)
            pts = [
                (-23 + ran(-2, 3), 151 + 43 * u, 82 - 71 * u),
                (s * (37 + 26 * outer), 158 + 56 * u, 134 - 72 * u),
                (s * (82 + 27 * u), 139 - 28 * u, 103 - 77 * u),
                (s * (77 + 14 * u), 35 - 24 * u + ran(-12, 12), 44 - 72 * u),
            ]
            sweep(pts, ran(5.5, 10.5), (s * 0.81, 0.31, 1))
        for j in range(7):
            x = ran(62, 82) * s
            sweep(
                [
                    (-15, 165, 74),
                    (x, 169, 128),
                    (x * 1.03, 65, 69),
                    (x + ran(-6, 7), ran(-36, 49), ran(29, 74)),
                ],
                ran(0.48, 2.6),
                (s * 0.56, 0, 1),
                10,
                True,
            )

    # Curve the part away from the centre line. Shorter flyaways cross the
    # main fringe, following the convexity of the forehead towards the temples.
    def forelock(side, u, tip, width, fine=False):
        # Give the guide clearance above the rims of her glasses.
        clearance = 0 if soft else 1
        root = (-24 if soft else -21) + ran(-3, 3)
        end = 65 + 9 * clearance + 14 * u + ran(-4, 3)
        depth = 117 + ran(1, 6)
        sweep(
            [
                (root, 144 + 28 * u, 96 - 21 * u),
                (root + side * (10 + 11 * u), 109 + 5 * clearance + 24 * u, depth + 12),
                (side * (39 + 12 * clearance + 27 * u), 91 + 11 * clearance + 45 * u, depth + 3 - 12 * u),
                (side * end, tip + 12 * clearance, 67 - 9 * u),
            ],
            width,
            (0.38 * side, 0.24, 1),
            11,
            fine,
        )

    if look == 1 and not soft:
        for i in range(38):
            x = ran(-62, 62)
            sweep(
                [
                    (-8, 176, 66),
                    (x * 0.89, 152, 128),
                    (x * 1.1, 118, 126 - 0.006 * x * x),
                    (x, ran(85, 99) - 0.004 * x * x, 113 - 0.007 * x * x),
                ],
                ran(2, 5),
                (x / 80, 0.18, 1),
            )
    for side, count in [(-1, 8), (1, 17)]:
        for j in range(count):
            u = j / (count - 1)
            forelock(side, u, ran(35, 73) + u * 24, ran(4, 8.5))
        for j in range(5):
            forelock(side, ran(-0.24, 0.34), ran(17, 77), ran(0.58, 1.3), True)
    if soft:
        for x, y in [(-47, 74), (-38, 89), (-27, 99), (-5, 94), (14, 96), (29, 87), (44, 76), (58, 53)]:
            for _ in range(4):
                dx = x + ran(-5, 5)
                z = 113 - 25 * (dx / 64) ** 2
                sweep(
                    [
                        (-24, 155, 92),
                        (-11 + 0.21 * dx, 122, 139),
                        (dx - 12, 112, z + 11),
                        (dx, y + ran(-9, 9), z),
                    ],
                    ran(0.67, 3.4),
                    (x / 79, 0.1, 1),
                    9,
                    True,
                )
        return
    # A dark continuous underlayer is visible through the fine outer locks.
    for side in [-1, 1]:
        for j in range(14):
            a = 0.98 + j * 0.145
            x = side * sin(a)
            z = cos(a)
            path = []
            for k in range(8):
                t = k / 7
                pt = V(
                    (
                        x * (76 + 13 * sin(pi * t) + 3 * t),
                        121 - t * (212 + 27 * sin(a) + 13 * sin(6 * a) + ran(-6, 6)),
                        z * (103 + 9 * sin(t * pi)) - 6 + sin(t * 4 + a) * 9,
                    )
                )
                path.append(mm(pt))
            start = len(m.verts)
            m.tube(
                path, [0.008, 0.013, 0.018, 0.019, 0.017, 0.016, 0.014, 0.003], rgb(rng.choice(colors)), 6
            )
            for i in range(start, len(m.verts)):
                sway = clamp((0.095 - (m.verts[i][2] - m.offset.y)) / 0.18)
                m.delta("Sway", i, (14 * sway, sway, 5 * sway))
        for j in range(13):
            t = j / 12
            sweep(
                [
                    (-19, 153 + 20 * t, 78),
                    (side * (19 + 15 * t), 138 + 55 * t, 122),
                    (side * (79 + 7 * t), 121, 92),
                    (side * (72 + 12 * t), 48 - 92 * t, 55 + 20 * t),
                ],
                ran(2, 6),
                (side * 0.82, 0.2, 1),
            )
    # Shoulder-length waves with a curved edge at the nape.
    for j in range(66):
        a = 1.03 + j / 65 * (tau - 2.06) + ran(-0.03, 0.03)
        normal = (sin(a), 0, cos(a))
        w = ran(7.8, 13.5)
        t0 = point(a, 0.37, 5)
        t1 = point(a, 0.12, 13)
        length = ran(85, 129) + 14 * sin(a * 4) + 23 * max(0, -cos(a))
        side = sin(a)
        t2 = V((side * ran(89, 120), 2, cos(a) * 135))
        t3 = V((side * ran(77, 101), -length, cos(a) * 143 + 17 * sin(a * 5)))
        sweep([t0, t1, t2, t3], w, normal)
        if j % 2:
            sweep([t0, t1, t2 + V((side * 19, 0, 0)), t3 + V((side * 21, -11, 8))], 1.62, normal, 9, True)
