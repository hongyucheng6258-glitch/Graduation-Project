"""Campus buildings. Local z points to the steps, y is height above the square."""

from math import cos, sin, pi, tau
from random import Random

from meshkit import Asset, bake_occlusion, rgb

# Location and yaw match campus-layout.js. Dimensions are checked against it after export.
SITES = {
    "union": (-33, -6, 1.03, 32, 2, 0xBA6748),
    "study": (0, -52, 0, 46, 5, 0xF0EBDD),
    "life": (30, 39, -1.84, 30, 2, 0xF2E3C6),
    "office": (44, -46, -0.35, 28, 4, 0xE0CDA6),
}
REQUIRED = {"Envelope", "Facing", "Alloy", "Lobby", "Pane", "Return", "Lit"}
DARK, INK, BRASS = map(rgb, (0x333C3C, 0x243033, 0xB98953))
OAK, CHALK, SAGE = map(rgb, (0xC68A53, 0xE5DECC, 0x477263))
SLATE, SOFFIT, ROOF = map(rgb, (0x6D7775, 0x935E3C, 0xA9ABA5))
SHADE = rgb(0x272B30)


def arc(batch, x, y, z, r, depth, width, start, end, tint, n=24, rise=None):
    # A profiled arch with a solid reveal, modelled as one continuous bent extrusion.
    rise = r if rise is None else rise
    rings = []
    for i in range(n + 1):
        a = start + (end - start) * i / n
        rings.append(
            [
                (x + (r + u) * cos(a), y + (rise + u) * sin(a), z + v)
                for u, v in [(0, -depth / 2), (0, depth / 2), (width, depth / 2), (width, -depth / 2)]
            ]
        )
    batch.profile(rings, tint)


def tile_uv(collection):
    # Project the joints in metres, keeping adjacent stone panels in phase.
    mesh = next(obj.data for obj in collection.objects if obj.active_material.name == "Facing")
    uv = mesh.uv_layers.active.data
    for face in mesh.polygons:
        n = face.normal
        for i in face.loop_indices:
            x, neg_z, y = mesh.vertices[mesh.loops[i].vertex_index].co
            uv[i].uv = ((x if abs(n.x) < 0.7 else -neg_z) / 4, (y if abs(n.z) < 0.7 else neg_z) / 4)


class Building:
    def __init__(self, name):
        x, z, angle, self.w, self.floors, tone = SITES[name]
        self.h = 3.6 * self.floors + 1.9
        self.key = name
        self.rng = Random(171 + self.w)
        self.tone = rgb(tone)
        self.asset = Asset("campus-" + name, (x, 0, z), angle)
        self.wall = self.asset["Facing"]
        self.body = self.asset["Envelope"]
        self.metal = self.asset["Alloy"]
        self.fine = self.asset["Envelope.near"]
        self.back = self.asset["Envelope.back"]
        self.lamp = self.asset["Lit"]
        self.roof = self.asset["Envelope.roof"]
        self.accent = {"union": rgb(0x84422F), "office": rgb(0x345358), "life": SAGE, "study": rgb(0x425B68)}[
            name
        ]

    def pane(self, layer, x, y, w, h, z):
        self.asset[layer].quad(
            (x - w / 2, y - h / 2, z),
            (x + w / 2, y - h / 2, z),
            (x + w / 2, y + h / 2, z),
            (x - w / 2, y + h / 2, z),
            self.rng.random(),
        )

    def block(self, x, w, h):
        # A masonry block wraps all the way round. The backing stops well behind the glass.
        self.wall.box((x, h / 2, -0.75), (w, h, 13.2), self.tone)
        self.body.box((x, h + 0.025, 0.24), (w + 0.26, 0.19, 15.6), SLATE)
        self.body.box((x, h + 0.14, 0.24), (w - 0.51, 0.09, 14.86), ROOF)
        for s in [-1, 1]:
            self.wall.box((x + s * (w / 2 - 0.11), h + 0.19, 0.23), (0.23, 0.53, 15.5), self.tone)
            self.wall.box((x, h + 0.19, 0.23 + 7.63 * s), (w - 0.35, 0.53, 0.23), self.tone)
            self.metal.box((x, h + 0.46, 0.23 + 7.63 * s), (w + 0.15, 0.08, 0.37), SLATE)
        # Ventilated skylight, service belt and rows of blue-grey collectors.
        self.roof.box((x, h + 0.51, -3.55), (w * 0.44, 0.78, 3.46), CHALK)
        self.roof.box((x, h + 0.93, -3.55), (w * 0.44 + 0.23, 0.11, 3.66), SLATE)
        for i in range(max(3, int(w * 0.28))):
            u = x - w * 0.19 + i * 1.36
            self.roof.box((u, h + 0.997, -3.55), (1.24, 0.04, 3.36), rgb(0x647B81))
        for row in range(2):
            for i in range(int(w / 2.1) - 2):
                u = x - w / 2 + 3.38 + i * 2.1
                v = 1.04 + row * 2.03
                self.roof.box((u, h + 0.33, v), (2, 0.25, 1.64), SLATE)
                for d in [-0.49, 0.49]:
                    self.roof.box((u + d, h + 0.47, v), (0.94, 0.046, 1.56), rgb(0x3F5565))
        for s in [-1, 1]:
            for i in range(3):
                u = x + s * (w / 2 - 1.86)
                v = -2.16 - i * 1.42
                self.roof.box((u, h + 0.55, v), (1.31, 0.73, 1.25), rgb(0xCBCAC2))
                self.roof.tube([(u, h + 0.92, v), (u, h + 0.98, v)], 0.49, DARK, 12)
                for a in range(5):
                    self.roof.box((u, h + 0.99, v - 0.36 + 0.18 * a), (0.86, 0.04, 0.046), ROOF)

        # Long side ribbons stop at the corners. Back and side geometry can be culled as a unit.
        for level in range(self.floors):
            yy = 2.45 if level == 0 else 6.89 + (level - 1) * 3.6
            ht = 3.1 if not level else 2.42
            for dx, dz, nx, nz, span, bays in [
                (x, -7.36, 0, -1, w - 2, round(w / 4)),
                (x - w / 2, -0.75, -1, 0, 11, 3),
                (x + w / 2, -0.75, 1, 0, 11, 3),
            ]:
                if self.key == "study" and nx * x < 0:
                    continue
                gap = span / bays
                for i in range(bays):
                    u = (i + 0.5) * gap - span / 2
                    cx = dx + nz * u
                    cz = dz - nx * u
                    ww = gap - 0.32

                    def box(dy, out, width, height, dep, color):
                        self.back.box(
                            (cx + nx * out, yy + dy, cz + nz * out),
                            (width if nz else dep, height, dep if nz else width),
                            color,
                        )

                    box(0, 0.054, ww + 0.13, ht + 0.14, 0.118, INK)
                    self.asset["Return"].quad(
                        *[
                            (cx + 0.12 * nx + du * nz, yy + dv, cz + 0.12 * nz - du * nx)
                            for du, dv in [
                                (-ww / 2, -ht / 2),
                                (ww / 2, -ht / 2),
                                (ww / 2, ht / 2),
                                (-ww / 2, ht / 2),
                            ]
                        ],
                        self.rng.random()
                    )
                    box(0, 0.164, 0.077, ht, 0.1, DARK)
                    box(ht * 0.26, 0.167, ww, 0.058, 0.1, DARK)
                    box(-ht / 2 - 0.12, 0.164, ww + 0.29, 0.17, 0.37, CHALK)

    def foyer(self):
        w = self.w
        self.body.box((0, 2.48, 5.97), (w - 0.38, 4.92, 0.19), SHADE)
        self.body.box((0, 0.44, 6.87), (w - 0.4, 0.88, 2.03), SLATE)
        self.body.box((0, 4.93, 6.99), (w - 0.32, 0.24, 2.45), DARK)
        # The central 5.12 metres are clear for the existing moving door panels.
        for s in [-1, 1]:
            count = {"study": 10, "life": 6, "union": 7, "office": 6}[self.key]
            pitch = (w / 2 - 3.05) / count
            for i in range(count):
                x = s * (2.56 + pitch * (i + 0.5))
                self.pane("Lobby", x, 2.84, pitch, 3.97, 7.65)
                self.metal.box((x + s * pitch * 0.5, 2.84, 7.73), (0.077, 4.1, 0.21), DARK)
                self.metal.box((x, 3.995, 7.74), (pitch, 0.062, 0.17), DARK)
                if i % 2 == 0:
                    self.lamp.box((x, 4.33, 6.76), (pitch * 1.64, 0.048, 0.13))
                    self.display(x, pitch)
                else:
                    self.body.box((x, 2.58, 6.15), (pitch * 0.92, 3.3, 0.09), rgb(0x745040))
                    for d in range(8):
                        self.fine.box(
                            (x - pitch * 0.39 + d * pitch * 0.112, 2.57, 6.29), (0.063, 3.21, 0.1), OAK
                        )
            for x in [2.68, w / 2 - 0.29]:
                self.metal.box((s * x, 2.56, 7.68), (0.26, 4.98, 0.78), DARK)
            self.lamp.box((s * 1.12, 3.64, 6.91), (2, 0.057, 0.14))
        for i in range(27):
            self.body.box(((i - 13) * 0.188, 2.47, 6.21), (0.132, 3.19, 0.11), SOFFIT if i % 2 else OAK)
        self.body.box((0, 1.44, 6.74), (3.15, 0.9, 0.72), self.accent)
        self.body.box((0, 1.91, 6.74), (3.29, 0.066, 0.81), CHALK)
        # A thin metal fascia wraps the soffit at each entrance.
        width = {"study": 12.1, "union": 10.6, "life": 7.9, "office": 9.8}[self.key]
        self.metal.box((0, 4.924, 8.67), (width, 0.724, 2.52), self.accent)
        self.metal.box((0, 5.31, 8.67), (width + 0.19, 0.085, 2.65), BRASS)
        for j in range(12):
            self.body.box((0, 4.515, 7.78 + j * 0.185), (width - 0.08, 0.09, 0.13), SOFFIT if j % 2 else OAK)
        self.lamp.box((0, 4.454, 9.69), (width - 0.38, 0.039, 0.065))

    def display(self, x, pitch):
        self.body.box((x, 1.27, 6.76), (pitch * 1.34, 0.8, 0.57), SOFFIT)
        self.body.box((x, 1.69, 6.76), (pitch * 1.42, 0.075, 0.69), CHALK)
        if self.key == "union":
            # Abstract sculptures and colourful exhibition plinths in the gallery.
            for j in range(3):
                dx = x + (j - 1) * 0.57
                h = 0.18 + j * 0.124
                self.fine.box((dx, 1.71 + h / 2, 6.78), (0.49, h, 0.45), CHALK)
                arc(
                    self.fine,
                    dx,
                    2.03 + h,
                    6.77,
                    0.167,
                    0.17,
                    0.095,
                    0.0,
                    tau,
                    [BRASS, SAGE, rgb(0xBC583B)][j],
                    14,
                )
        elif self.key == "life":
            for j in range(3):
                for row in range(3):
                    xx = x + (j - 1) * 0.54
                    self.fine.box(
                        (xx, 2.09 + row * 0.56, 6.39), (0.526, 0.55, 0.36), CHALK if (row + j) % 3 else SAGE
                    )
                    self.fine.box((xx + 0.17, 2.08 + row * 0.56, 6.585), (0.074, 0.123, 0.052), DARK)
        else:
            for d in [-0.62, 0.62]:
                self.fine.box((x + d, 1.98, 6.79), (0.067, 0.47, 0.09), DARK)
                self.fine.box((x + d, 2.22, 6.78), (0.91, 0.52, 0.095), INK)
                self.fine.box((x + d, 2.21, 6.84), (0.851, 0.451, 0.023), rgb(0x647E87))

    def gallery(self, left, right, n, level, z=7.39, blades=True):
        low = 5.17 + 3.6 * (level - 1)
        step = (right - left) / n
        cy = low + 1.76
        self.body.box(((left + right) / 2, cy, 5.99), (right - left, 3.57, 0.21), SHADE)
        self.metal.box(((left + right) / 2, low + 0.19, z), (right - left, 0.42, 0.37), INK)
        self.body.box(((left + right) / 2, low + 0.17, 6.67), (right - left, 0.31, 1.9), SLATE)
        for i in range(n):
            x = left + step * (i + 0.5)
            self.pane("Pane", x, cy, step, 3.31, z)
            for dx in [-step / 2, 0]:
                self.metal.box((x + dx, cy, z + 0.093), (0.084, 3.42, 0.186), DARK)
            self.metal.box((x, low + 2.77, z + 0.088), (step, 0.076, 0.145), DARK)
            self.body.box((x, low + 0.58, z - 0.32), (step - 0.09, 0.5, 0.17), SLATE)
            if blades:
                self.wall.box((x - step * 0.5, cy, z + 0.157), (0.273, 3.6, 0.71), self.tone)
            if self.rng.random() > 0.21:
                self.lamp.box((x, low + 2.99, 6.48), (step * 0.74, 0.044, 0.17))
            drop = self.rng.choice([0.22, 0.63, 0.8, 1.12, 1.56])
            self.body.box((x, low + 3.44 - 0.5 * drop, z - 0.25), (step - 0.17, drop, 0.056), rgb(0xAAA799))
            self.fine.box((x, low + 3.42 - drop, z - 0.22), (step - 0.12, 0.049, 0.076), SLATE)
            self.fine.box((x, low + 1.23, 6.89), (step * 0.71, 0.083, 0.57), OAK)
            self.fine.box((x + 0.38, low + 1.14, 6.42), (0.61, 0.79, 0.12), self.accent)

    def finish(self, palette):
        self.asset.finish(palette)
        tile_uv(self.asset.collection)
        bake_occlusion(self.asset.collection, {"Facing", "Envelope", "Alloy"}, {"Facing", "Alloy"})


def union(b):
    b.block(0, 32, b.h)
    b.foyer()
    b.gallery(-14.5, 14.5, 10, 1, 7.49, False)
    # Folded terracotta end walls frame a recessed gallery.
    b.wall.box((0, 8.875, 7.37), (32, 0.98, 2.56), b.tone)
    b.wall.box((0, 5.137, 7.21), (32, 0.48, 2.19), b.tone)
    b.metal.box((0, 5, 7.98), (31.7, 0.137, 1.02), INK)
    b.metal.box((0, 9.405, 7.998), (32.1, 0.083, 1.44), DARK)
    for s in [-1, 1]:
        b.wall.box((s * 15.31, 4.47, 7.12), (1.4, 8.97, 2.62), b.tone)
        b.wall.box((s * 5.86, 4.61, 7.35), (0.56, 9.22, 2.26), b.tone)
        for j in range(14):
            x = s * (11.38 + j * 0.245)
            b.wall.box((x, 6.94, 8.15), (0.15, 2.97, 0.56), b.tone, s * 0.35)
        b.metal.box((s * 9.95, 4.28, 8.37), (8.18, 0.142, 1.73), DARK)
        for j in range(4):
            x = s * (6.68 + 2.08 * j)
            b.fine.tube([(x, 4.28, 9.16), (x, 4.89, 7.87)], 0.024, DARK, 5)
        for j in range(3):
            b.lamp.box((s * (7.5 + j * 2.29), 4.19, 8.86), (1.76, 0.045, 0.087))
    # Sawtooth studio skylights and the fly tower break up the roof silhouette.
    b.wall.box((-10.2, 9.88, -2.28), (6.85, 2.27, 7.52), b.tone)
    b.metal.box((-10.2, 11.06, -2.28), (7.06, 0.136, 7.74), DARK)
    for i in range(3):
        z = 1.07 + i * 1.91
        b.roof.profile(
            [[(x, 9.53, z), (x, 10.74, z), (x, 9.53, z + 1.73)] for x in [-5.4, 12.31]], rgb(0x849BA2)
        )
        b.roof.box((3.46, 10.76, z), (17.95, 0.1, 0.15), DARK)
    # A paved café terrace keeps the central landing and western bike racks free.
    b.wall.box((12.87, 0.00, 10.48), (7.41, 0.165, 4.45), rgb(0xC9B8A1))
    for idx, (x, z) in enumerate([(10.97, 10.64), (14.39, 10.37)]):
        b.metal.tube([(x, 0.07, z), (x, 3.047, z)], 0.035, DARK, 8)
        b.body.tube([(x, 0.77, z), (x, 0.842, z)], 0.593, OAK, 22)
        b.body.tube([(x, 0.077, z), (x, 0.166, z)], 0.315, SLATE, 12)
        for side in [-1, 1]:
            u = x + side * 0.278
            b.fine.tube([(u, 0.846, z), (u, 0.857, z)], 0.113, CHALK, 10)
            b.fine.tube([(u, 0.86, z), (u, 0.988, z)], [0.054, 0.069], CHALK, 12)
            b.fine.tube([(u, 0.989, z), (u, 0.99, z)], 0.06, SOFFIT, 10)
        for j in range(12):
            a, c = j * tau / 12, (j + 1) * tau / 12

            def pt(t, r, h):
                return x + r * sin(t), h, z + r * cos(t)

            tint = rgb(0xF5EBD4 if j % 2 else 0xE7D6BA)
            b.body.quad(
                pt(a, 0.045, 3.072), pt(a, 1.446, 2.595), pt(c, 1.446, 2.595), pt(c, 0.045, 3.072), tint
            )
            b.body.quad(
                pt(a, 1.446, 2.503), pt(c, 1.446, 2.503), pt(c, 1.446, 2.595), pt(a, 1.446, 2.595), tint
            )
            b.body.quad(
                pt(c, 0.045, 3.061), pt(c, 1.446, 2.582), pt(a, 1.446, 2.582), pt(a, 0.045, 3.061), tint
            )
            b.fine.tube([pt(a, 0, 3.045), pt(a, 1.445, 2.56)], 0.013, DARK, 4)
        for j in range(3):
            a = j * tau / 3 + idx * 0.58
            b.body.tube([pt(a, 0.919, 0.494), pt(a, 0.919, 0.572)], 0.248, OAK, 10)
            b.body.box(pt(a, 1.136, 0.92), (0.42, 0.26, 0.057), SOFFIT, a)
            for v in [-0.17, 0.17]:
                b.body.tube([pt(a + v, 0.984, 0.083), pt(a + v, 1.109, 0.939)], 0.027, DARK, 5)
                b.body.tube([pt(a + v, 0.78, 0.083), pt(a + v, 0.78, 0.53)], 0.021, DARK, 5)


def study(b):
    # Two independent pale stone wings connected by recessed glazed bridges.
    for s in [-1, 1]:
        x = s * 14.83
        b.block(x, 16.34, b.h)
        b.wall.box((s * 7.82, 9.92, 7.09), (2.38, 19.9, 2.73), b.tone)
        b.wall.box((s * 22.3, 9.92, 7.09), (1.43, 19.9, 2.73), b.tone)
        for l in range(1, 5):
            b.gallery(x - 6.94, x + 6.94, 4, l)
            b.wall.box((x, 5.44 + 3.6 * (l - 1), 7.41), (16.13, 0.77, 1.83), b.tone)
            b.metal.box((x, 5.88 + 3.6 * (l - 1), 7.76), (15.9, 0.083, 1.04), SLATE)
        b.wall.box((x, 19.64, 7.31), (16.35, 1.12, 2.17), b.tone)
        for j in range(3):
            u = x + (j - 1) * 3.48
            b.wall.box((u, 12.41, 8.02), (0.39, 14.36, 0.97), b.tone)
        # Warm fins on the stair cores lead the eye into the central court.
        for k in range(6):
            b.metal.box((s * (5.49 + k * 0.189), 12.31, 6.2), (0.107, 14.63, 0.54), BRASS)
    b.body.box((0, 2.55, -0.91), (13.37, 5.1, 13.0), SLATE)
    b.foyer()
    for level in (1, 3):
        y = 5.26 + (level - 1) * 3.6
        b.body.box((0, y, 1.12), (13.42, 0.38, 7.27), SLATE)
        b.body.box((0, y + 3.51, 1.12), (13.42, 0.36, 7.27), SLATE)
        for z in [-2.34, 4.57]:
            b.metal.box((0, y + 1.05, z), (13.37, 0.067, 0.104), DARK)
            for j in range(-5, 6):
                b.metal.box((j * 1.27, y + 1.75, z), (0.093, 3.49, 0.154), INK)
                if z > 0:
                    b.pane("Pane", j * 1.27, y + 1.75, 1.27, 3.4, z - 0.072)
                else:
                    x = j * 1.27
                    b.asset["Return"].quad(
                        (x + 0.64, y, z),
                        (x - 0.64, y, z),
                        (x - 0.64, y + 3.43, z),
                        (x + 0.64, y + 3.43, z),
                        0.77,
                    )
        for i in [-1, 0, 1]:
            b.lamp.box((i * 3.45, y + 3.18, 2.57), (2.84, 0.042, 0.12))
    for j in range(-4, 5):
        b.metal.box((j * 1.42, 5.14, 6.02), (0.095, 0.26, 3.96), DARK)


def life(b):
    b.block(0, 30, b.h)
    b.foyer()
    b.gallery(-14.54, 14.54, 10, 1, 7.1, False)
    # A deep arcade has six arches over the two shopfronts.
    for s in [-1, 1]:
        for j in range(4):
            x = s * (4.14 + j * 3.43)
            b.wall.tube(
                [(x, 0.04, 8.51), (x, 0.56, 8.51), (x, 2.97, 8.51), (x, 3.21, 8.51)],
                [0.33, 0.25, 0.24, 0.32],
                b.tone,
                12,
            )
            b.metal.tube([(x, 0.062, 8.51), (x, 0.29, 8.51)], 0.35, b.accent, 12)
            if j < 3:
                x += s * 1.715
                arc(b.wall, x, 3.12, 8.51, 1.45, 0.56, 0.57, 0, pi, b.tone, 18, 1.36)
                arc(b.metal, x, 3.12, 8.79, 1.434, 0.103, 0.055, 0, pi, BRASS, 18, 1.35)
                b.metal.tube([(x, 4.61, 8.28), (x, 3.74, 8.28)], 0.021, INK, 6)
                b.lamp.tube([(x, 3.52, 8.28), (x, 3.8, 8.28)], [0.19, 0.081], 1, 12)
        # Planter troughs at the front of the screened upper loggia.
        b.wall.box((s * 9.29, 5.19, 8.11), (11.51, 0.69, 1.83), b.tone)
        for j in range(4):
            x = s * (5.27 + j * 2.685)
            b.body.box((x, 5.736, 8.36), (2.57, 0.44, 0.76), b.accent)
            b.body.box((x, 5.952, 8.36), (2.44, 0.11, 0.685), rgb(0x555A35))
        for j in range(11):
            x = s * (4.15 + j)
            b.body.box((x, 7.166, 8.38), (0.13, 3.32, 0.22), OAK)
            b.body.box((x, 8.74, 8.26), (0.147, 0.233, 2.17), SOFFIT)
        for y in [6.42, 6.74]:
            b.metal.box((s * 9.27, y, 8.11), (10.55, 0.063, 0.083), DARK)
        b.wall.box((s * 14.77, 6.98, 7.12), (0.46, 4.13, 2.79), b.tone)
    b.metal.box((0, 9.08, 7.88), (30.64, 0.38, 3.25), b.accent)
    b.wall.box((0, 5.18, 7.51), (30, 0.54, 2.52), b.tone)
    # Roof conservatory with a shallow cylindrical vault and narrow ribs.
    for j in range(12):
        a, c = j * pi / 12, (j + 1) * pi / 12

        def pt(t, z):
            return 3.82 * cos(t), 9.32 + 2.06 * sin(t), z

        b.body.quad(pt(a, 7.31), pt(a, -5.7), pt(c, -5.7), pt(c, 7.31), rgb(0x7BA1A1))
        b.metal.box(pt(a, 0.79), (0.069, 0.078, 13.19), b.accent)
        b.pane(
            "Pane",
            3.82 * 0.5 * (cos(a) + cos(c)),
            9.28 + sin(a) * 0.99,
            3.82 * (cos(a) - cos(c)),
            max(0.14, 1.98 * sin(a)),
            7.35,
        )
    for j in range(8):
        arc(b.metal, 0, 9.31, 7.49 - j * 1.91, 3.81, 0.107, 0.115, 0, pi, b.accent, 18, 2.06)


def office(b):
    b.block(0, 28, b.h)
    b.foyer()
    b.wall.box((0, 5.24, 7.53), (28, 0.63, 2.63), b.tone)
    for s in [-1, 1]:
        for level in range(1, 4):
            b.gallery(s * 9.52 - 3.74, s * 9.52 + 3.74, 3, level, 7.28, False)
            b.wall.box((s * 9.53, 5.32 + 3.6 * (level - 1), 7.15), (8.85, 0.7, 2.32), b.tone)
        for j in range(4):
            x = s * (5.75 + 2.52 * j)
            b.wall.box((x, 8.36, 7.41), (0.62, 16.66, 2.08), b.tone)
            b.wall.box((x, 0.72, 7.41), (0.87, 1.42, 2.24), b.tone)
        x = s * 4.82
        b.wall.tube(
            [(x, 1.02, 8.16), (x, 1.65, 8.16), (x, 1.795, 8.16), (x, 11.96, 8.16), (x, 12.23, 8.16)],
            [0.65, 0.65, 0.525, 0.48, 0.69],
            b.tone,
            20,
        )
        for i in range(7):
            a = (i - 3) * 0.398
            b.fine.tube(
                [
                    (x + 0.506 * sin(a), 1.92, 8.16 + 0.506 * cos(a)),
                    (x + 0.46 * sin(a), 11.95, 8.16 + 0.46 * cos(a)),
                ],
                0.031,
                CHALK,
                5,
            )
        b.metal.tube([(x, 11.83, 8.16), (x, 12.09, 8.16)], 0.563, BRASS, 20)
    b.wall.box((0, 16.04, 7.11), (28.06, 1.25, 2.83), b.tone)
    for y in (15.39, 16.72):
        b.metal.box((0, y, 7.49), (28.37, 0.125, 2.36), BRASS)
    b.body.box((0, 10.63, 6.02), (10.2, 11.47, 0.26), SHADE)
    for j in range(-4, 5):
        x = j * 1.093
        b.pane("Pane", x, 10.39, 1.094, 10.56, 7.22)
        b.metal.box((x - 0.54, 10.38, 7.32), (0.087, 10.53, 0.203), BRASS)
    for y in [8.76, 12.35]:
        b.metal.box((0, y, 7.32), (10.57, 0.167, 0.196), BRASS)
    arc(b.wall, 0, 12.03, 8.145, 4.26, 1.19, 1.175, 0, pi, b.tone, 36, 3.41)
    arc(b.metal, 0, 12.03, 8.738, 4.257, 0.078, 0.114, 0, pi, BRASS, 36, 3.41)
    # The dial and hour marks are static. Two lightweight hands use the local time in Three.
    b.metal.tube([(0, 11.83, 7.41), (0, 11.83, 8.07)], 1.914, BRASS, 48)
    b.body.tube([(0, 11.83, 8.075), (0, 11.83, 8.14)], 1.816, rgb(0xF5E6BD), 48)
    for j in range(12):
        a = tau * j / 12
        b.metal.tube(
            [(1.38 * sin(a), 11.83 + 1.38 * cos(a), 8.17), (1.71 * sin(a), 11.83 + 1.71 * cos(a), 8.17)],
            0.06,
            INK,
            6,
        )
    b.metal.tube([(0, 11.83, 8.17), (0, 11.83, 8.41)], 0.138, BRASS, 16)


def generate(palette):
    for kind, make in [("union", union), ("study", study), ("life", life), ("office", office)]:
        b = Building(kind)
        make(b)
        b.finish(palette)
