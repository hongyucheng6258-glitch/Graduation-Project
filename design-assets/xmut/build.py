"""Blender 4.5 LTS. Rebuild the editable XMUT kit and compact, named web meshes."""

from pathlib import Path
from math import atan2, cos, hypot, pi, sin, tan, tau
from mathutils import Vector
from mathutils.geometry import tessellate_polygon
from random import Random
from collections import defaultdict
import bpy
import json
import runpy
import os
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parent
OUT = ROOT.parents[1] / "web/frontend/student/public/models/xmut"
PACK = os.getenv("GLTFPACK", "gltfpack")
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = "METRIC"
scene.unit_settings.scale_length = 1
rng = Random(600)
stone = 0xE9E6DC
trim = 0xFAF6E9
grey = 0xAAA99E
base = 0x777872
rail = 0x666C6C
glass = 0x537C89
dark = 0x24383E
alum = 0xC6CBC7
clay = 0x944B39
data = defaultdict(lambda: [[], [], []])
counts, templates = {}, {}
materials = {}
offset = (0, 0, 0)
detail = 0
facades = []
masses = defaultdict(list)


def color(c):
    return tuple((((c >> i) & 255) / 255) ** 2.2 for i in (16, 8, 0))


def rotate(x, z, a):
    return x * cos(a) + z * sin(a), z * cos(a) - x * sin(a)


def begin(key):
    global item, offset, detail
    item, offset, detail = key, (0, 0, 0), 0


def face(vertices, c, kind="wall", ao=1):
    vs, fs, cs = data[item, kind, detail]
    start = len(vs)
    ox, oz, a = offset
    col = color(c)
    for i, (x, y, z) in enumerate(vertices):
        X, Z = rotate(x, z, a)
        vs.append((X + ox, -Z - oz, y))
        factor = ao[i] if isinstance(ao, tuple) else ao
        cs.append((*[min(1, v * factor) for v in col], 1))
    fs.append(tuple(range(start, start + len(vertices))))


def box(x, y, z, w, h, d, c=stone, kind="wall", angle=0, shade=1):
    # Y up, local front faces +Z. Vertex irradiance is baked into COLOR_0.
    points = []
    for u, v, t in (
        (-1, -1, -1),
        (1, -1, -1),
        (1, 1, -1),
        (-1, 1, -1),
        (-1, -1, 1),
        (1, -1, 1),
        (1, 1, 1),
        (-1, 1, 1),
    ):
        dx, dz = rotate(u * w * 0.5, t * d * 0.5, angle)
        points.append((x + dx, y + v * h * 0.5, z + dz))
    for indices in ((4, 5, 6, 7), (1, 0, 3, 2), (0, 4, 7, 3), (5, 1, 2, 6), (7, 6, 2, 3), (0, 1, 5, 4)):

        def light(i):
            return shade * (0.66 if points[i][1] < 0.2 else (0.91 if i in (0, 1, 4, 5) else 1))

        face([points[i] for i in indices], c, kind, tuple(light(i) for i in indices))


def post(x, z, y0, y1, r, c, n=12, top=None):
    def p(i, high):
        a = i * tau / n
        R = top if high and top is not None else r
        return (x + sin(a) * R, y1 if high else y0, z + cos(a) * R)

    for i in range(n):
        face((p(i, 0), p(i + 1, 0), p(i + 1, 1), p(i, 1)), c, "wall", (0.62, 0.62, 1, 1))
    face([p(i, 1) for i in range(n)], c)


def solid(x, z, w, d, a=0):
    masses[item].append([round(i, 4) for i in (x, z, w, d, a)])


def sign(text, x, y, z, w, h, angle=0, style="ink"):
    facades.append([item, text, x, y, z, w, h, angle, style])


def gate():
    global detail
    begin("Gate")
    # Pale, warm cladding above a continuous grey granite plinth.
    stone = 0xEBE3D2
    trim = 0xF6EEDB
    dado = 0xB1AA9B
    for s in (-1, 1):
        for x, w, d, h in [(s * 11.9, 2.18, 7, 14.79), (s * 19.3, 4, 6.4, 11.4)]:
            solid(x, 0, w, d)
            box(x, h / 2, 0, w, h, d, stone)
            box(x, 1.81, 0, w + 0.12, 3.62, d + 0.12, dado)
            for y in [0.09, 3.56, 3.76, h - 0.16]:
                box(x, y, 0, w + 0.25, 0.13, d + 0.25, 0xBAB6A7)
            for side in [-1, 1]:
                Z = side * (d / 2 + 0.085)
                if w > 3:
                    box(x, 1.64, Z, 2.12, 1.37, 0.14, 0x555043)
                    box(x, 1.64, Z + side * 0.08, 1.96, 1.19, 0.09, dark, "glass")
                    for i in [-0.49, 0, 0.49]:
                        box(x + i, 1.64, Z + side * 0.15, 0.068, 1.27, 0.06, rail)
                    box(x, 0.92, Z + side * 0.1, 2.21, 0.085, 0.27, 0xD3C9B1)
                    for i in [-1.6, 0, 1.6]:
                        box(x - side * (w / 2 + 0.08), 1.64, i, 0.09, 1.2, 1.1, glass, "glass")
                else:
                    box(x, h - 1.1, Z, 0.17, 2.2, 0.09, 0x49473B)
                    for u in [-0.25, 0.25]:
                        box(x + u, h - 1.1, Z, 0.075, 2.2, 0.12, trim)
            detail = 1
            for i in range(1, int(h / 0.82) + 1):
                box(x, i * 0.82, 0, w + 0.019, 0.01, d + 0.02, grey)
            for i in range(1, round(w / 0.82)):
                box(x - w / 2 + i * w / round(w / 0.82), h / 2, 0, 0.008, h, d + 0.024, grey)
            for i in range(1, 8):
                box(x, h / 2, d * (i / 8 - 0.5), w + 0.022, h, 0.016, grey)
            detail = 0
        box(s * 15, 11.18, 0, 6.6, 1.61, 4.2, stone)
        for z in [-1.9, 1.9]:
            box(s * 15, 10.1, z, 5.8, 0.55, 0.48, grey)
    box(0, 10.76, 0, 23.4, 2.96, 4.8, stone)
    # Ashlar returns under the lintel are visible from both approaches.
    box(0, 9.21, 0, 22.8, 0.21, 4.66, 0xCDC2B0)
    detail = 1
    for i in range(-12, 13):
        box(i * 0.84, 9.098, 0, 0.014, 0.019, 4.61, grey)
    for i in (-1, 0, 1):
        box(0, 9.096, i * 1.18, 21.63, 0.012, 0.014, grey)
    detail = 0
    for side in [-1, 1]:
        box(0, 9.52, side * 2.45, 22, 0.095, 0.23, trim)
        for i in range(-6, 7):
            box(i * 1.53, 9.4, side * 2.65, 0.18, 0.22, 0.66, grey)
            box(i * 1.53, 9.53, side * 2.94, 0.32, 0.18, 0.16, rail)
        for i in range(-12, 13):
            box(i * 0.84, 10.76, side * 2.401, 0.014, 2.96, 0.018, 0xBFBCAE)
        for y in [9.94, 10.76, 11.58]:
            box(0, y, side * 2.401, 21.6, 0.015, 0.018, 0xBFBCAE)
    sign("厦门理工学院", 0, 11.07, 2.45, 13.84, 1.89, 0, "gold")
    sign("明理精工 与时偕行", 0, 10.93, -2.44, 16.1, 1.97, pi)
    sign("厦门理工", 19.3, 7.77, 3.26, 1.91, 1.91, 0, "seal")
    # The masonry piers have projecting caps and deep, dark window reveals.
    for side in (-1, 1):
        for y in (11.18, 11.36):
            box(side * 19.3, y, 0, 4.21, 0.094, 6.63, grey)
        for x in (11.9, 19.3):
            for z in (-2.52, 2.52):
                box(side * (x - (1.16 if x < 12 else 2.07)), 1.65, z, 0.08, 1.32, 1.42, dark, "glass")
        box(side * 15, 11.57, 0, 6.5, 1.36, 4.84, stone)
        for dx in (-0.95, 0.95):
            box(side * 11.9 + dx, 9.23, 3.54, 0.048, 10.94, 0.09, 0xD4CDBA)
        for y in (14.32, 14.51, 14.73):
            box(side * 11.9, y, 0, 2.31, 0.078, 7.14, 0xACA994)
        # The sliding windows return around the small checkpoint sides.
        detail = 1
        for dx in [-1, 1]:
            x = side * 19.3 + dx * 2.08
            for y in (0.99, 2.29):
                box(x, y, 0, 0.13, 0.084, 4.57, alum)
            for j in (-2.19, -1.01, 0, 1.01, 2.19):
                box(x + dx * 0.06, 1.64, j, 0.044, 1.31, 0.07, rail)
        detail = 0
        # Open vehicle barriers by the two small portals.
        post(16.89 * side, 2.54, 0, 1.12, 0.15, rail, 6)
        for j in range(9):
            post(16.89 * side, 2.54, 1.12 + 0.35 * j, 1.47 + 0.35 * j, 0.046, trim if j % 2 else 0xB0422B, 5)
        solid(16.89 * side, 2.54, 0.29, 0.29)
    # The unbroken central span remains walkable.
    # One shared urn mesh is instanced on both flanks and the entrance forecourt.
    begin("Urn")
    for bottom, top, r0, r1, col in [
        (0, 0.13, 0.29, 0.26, grey),
        (0.13, 0.49, 0.21, 0.123, 0xDDCAAB),
        (0.49, 0.59, 0.123, 0.22, 0xCEB995),
        (0.59, 0.87, 0.22, 0.447, 0xEFDBB5),
        (0.87, 0.98, 0.465, 0.438, 0xF6E5C6),
        (0.98, 1.015, 0.398, 0.383, 0x664C35),
    ]:
        post(0, 0, bottom, top, r0, col, 14, r1)
    detail = 1
    for i in range(14):
        a = tau * i / 14
        post(0.359 * sin(a), 0.359 * cos(a), 0.716, 0.871, 0.032, 0xD1B993, 5, 0.086)


def pavilion():
    """Front tiled slope, overlapping clerestory and rear butterfly roof."""
    global detail
    begin("Pavilion")
    for x in (-3.68, 3.68):
        for z, h in [(3, 4.21), (0.58, 4.73), (-0.92, 3.86), (-3.25, 4.69)]:
            post(x, z, 0, h, 0.172, stone)
            box(x, 0.38, z, 0.44, 0.74, 0.44, 0xCDB997)
            solid(x, z, 0.45, 0.45)
        box(x, 3.44, 0, 0.34, 0.36, 7.2, stone)
        box(x, 0.49, -0.2, 0.46, 0.23, 6.11, 0xD4C5A9)
        solid(x, -0.2, 0.46, 6.11)
        box(x, 2.1, 3.184, 0.288, 2.42, 0.053, 0x302D27)
        box(x, 2.1, 3.217, 0.019, 2.23, 0.012, 0xB6A578)
    for z in (-3.25, -0.92, 3):
        box(0, 3.46, z, 7.89, 0.36, 0.32, stone)

    # Span between two points in a vertical section, with closed fascia and soffit.
    def rafter(x, w, z0, y0, z1, y1, thick, top, edge, bottom):
        a, b = x - w / 2, x + w / 2
        surf = [(a, y0, z0), (b, y0, z0), (b, y1, z1), (a, y1, z1)]
        if z0 < z1:
            surf.reverse()
        underside = [(u, y - thick, v) for u, y, v in surf]
        face(surf, top)
        face(underside[::-1], bottom)
        for k in range(4):
            face([surf[k], underside[k], underside[k - 1], surf[k - 1]][::-1], edge)

    for z0, y0, z1, y1 in [(4.37, 3.64, 0.16, 5.99), (0.94, 5.05, -1.21, 3.91), (-1.21, 3.91, -4.56, 5.46)]:
        rafter(0, 9.3, z0, y0, z1, y1, 0.225, 0x994E3A, stone, 0x906339)
        detail = 1
        for i in range(-24, 25):
            x = i * 0.187
            rafter(x, 0.054, z0, y0 + 0.044, z1, y1 + 0.044, 0.068, 0xCA7459, clay, 0x643328)
            rafter(x, 0.082, z0, y0 - 0.22, z1, y1 - 0.22, 0.114, 0x956B41, 0x92623F, 0xD09152)
        detail = 0
    # Tie the overlapping leaves together, and bear the rear leaf on a purlin.
    box(0, 5.052, 0.61, 8.21, 0.925, 0.224, 0x97673E)
    box(0, 4.48, -3.25, 8.21, 0.254, 0.246, 0x896242)
    box(0, 3.94, -1.21, 9.42, 0.12, 0.16, rail)
    box(0, 3.29, 3.31, 2.91, 0.78, 0.14, 0x1F2526)
    sign("蜂巢亭", 0, 3.28, 3.41, 2.45, 0.6, 0, "brass")


def palm():
    global detail
    begin("Palm")

    # Shared, uneven growth rings and a flared base. Twisting the scar
    # lines avoids a stack of cylinders without increasing the triangle count.
    def trunk(k, j):
        t = k / 25
        a = j * tau / 13
        radius = 0.211 + 0.17 * (1.0 - t) ** 16 + 0.019 * sin(3 * a + t * 2.7) + 0.008 * cos(k * 2.23 + a)
        h = 6.5 * t - 0.05 + 0.034 * sin(2 * a + 0.51 * k)
        return (sin(a) * radius + 0.16 * sin(t * pi), h, cos(a) * radius)

    for k in range(25):
        for j in range(13):
            face(
                [trunk(k, j), trunk(k, j + 1), trunk(k + 1, j + 1), trunk(k + 1, j)],
                0x928675 if k % 3 else 0x8C806B,
                "wall",
                (0.82, 0.82, 1, 1),
            )
    # Each pinna pair follows an arching rachis and twists down round the midrib.
    post(0, 0, 6.3, 7.74, 0.32, 0x72854A, 10, 0.226)
    for i in range(23):
        a = 2.4 * i + 0.22 * cos(i * 4.0)
        h = -3.48 + i * 0.274 + 0.28 * sin(i * 1.89)
        r = 3.92 - abs(i - 9) * 0.16

        def leaf(t, v=0):
            ang = a + 0.16 * sin(pi * t) * sin(i * 3.7)
            x, z = rotate(v, r * t + 0.31 * abs(v), ang)
            bend = 1.31 * sin(t * pi) - 0.29 * t**4
            twist = v * 0.29 * sin(a + 4.72 * t)
            return (x, 7.6 + h * t + bend - abs(v) * (0.46 + 0.63 * t) + twist, z)

        col = rng.choice([0x425E3C, 0x638145, 0x4C6A3E, 0x758C4C, 0x869850])
        if i < 4:
            col = [0x8D7548, 0x6C7237, 0x6F7A48, 0x546D3D][i]
        # A continuous midrib holds the offset, curling leaflets together.
        for k in range(10):
            u, v = k / 10, (k + 1) / 10
            width = 0.044 - 0.035 * u
            face(
                [leaf(u, -width), leaf(v, -width), leaf(v, width), leaf(u, width)],
                0x8F9957,
                "frond",
                (0.53, 0.69, 0.94, 0.79),
            )
        for j in range(19):
            t = j / 19
            w = 0.064 + 0.55 * sin((t + 0.025) * pi) ** 0.78
            for s in [-1, 1]:
                length = w * rng.uniform(0.73, 1.11)
                twist = 0.013 * sin(i + j * 7.4 + s)
                tip = t + 0.067 + 0.047 * t + twist
                face(
                    (
                        leaf(t),
                        leaf(t + 0.048),
                        leaf(tip, s * length),
                        leaf(tip - 0.019, s * length * 0.94),
                    ),
                    col,
                    "frond",
                    (0.69, 0.72, 1.22, 1.07),
                )

    # Far replacement: preserve the bend and crown silhouette without rendering
    # 874 separate pinnae for every palm across the lake.
    detail = 2
    post(0, 0, -0.05, 7.62, 0.283, 0x918472, 7, 0.207)
    for i in range(23):
        angle = i * 2.4 + 0.22 * cos(i * 4.0)
        h = -3.48 + i * 0.274 + 0.28 * sin(i * 1.89)
        r = 3.92 - abs(i - 9) * 0.16

        def blade(t, side):
            w = side * (0.043 + 0.4 * sin(pi * t))
            x, z = rotate(w, r * t + 0.31 * abs(w), angle + 0.16 * sin(pi * t) * sin(i * 3.7))
            return (x, 7.6 + h * t + 1.31 * sin(t * pi) - 0.29 * t**4 - abs(w) * 0.52, z)

        for k in range(5):
            t = k / 5
            face(
                [blade(t, -1), blade(t + 0.2, -1), blade(t + 0.2, 1), blade(t, 1)],
                [0x4A643A, 0x567344, 0x788A4C][i % 3],
                "frond",
                (0.81, 1, 1, 0.81),
            )
    detail = 0


def ornate():
    begin("Lamp")
    post(0, 0, -0.08, 0.64, 0.19, rail)
    post(0, 0, 0.61, 3.78, 0.082, 0x323C3C, 8, 0.052)
    post(0, 0, 3.76, 3.89, 0.091, 0x283438, 8, 0.169)
    post(0, 0, 3.89, 4.37, 0.149, 0xFFF3CB, 6, 0.228)
    for i in range(6):
        a = tau * i / 6
        face(
            [
                (sin(a + k) * r, y, cos(a + k) * r)
                for k, r, y in [
                    (-0.064, 0.158, 3.88),
                    (0.064, 0.158, 3.88),
                    (0.064, 0.24, 4.38),
                    (-0.064, 0.24, 4.38),
                ]
            ],
            dark,
        )
    post(0, 0, 4.37, 4.59, 0.294, 0x324442, 6, 0.047)
    post(0, 0, 4.58, 4.67, 0.051, dark, 6, 0.02)
    begin("Motto")
    solid(0, 0, 12, 3.4)
    # Faceted granite with a flat inscription surface and irregular flanks.
    boundary = [
        (-5.9, 0),
        (-6, 0.6),
        (-5.66, 1.46),
        (-5.4, 1.99),
        (-4.25, 2.14),
        (-2.1, 2.73),
        (-1.8, 2.62),
        (-0.32, 2.92),
        (1.76, 2.73),
        (3.42, 2.55),
        (4.9, 2.02),
        (5.47, 1.65),
        (5.88, 1.13),
        (5.95, 0.45),
        (5.67, 0),
    ]
    prev = None
    for size, z in [(0.94, 1.37), (1, 1.10), (1, 0.31), (0.96, -0.97), (0.84, -1.41)]:
        ring = [
            (x * size, y * size, z if prev is None else z + rng.uniform(-0.15, 0.15)) for x, y in boundary
        ]
        if prev is None:
            face(list(reversed(ring)), 0xE6E2DA)
        else:
            for i in range(len(ring) - 1):
                face([prev[i], ring[i + 1], ring[i]], rng.choice([0xB8AD99, 0xCDC0A3, 0xC5B597]))
                face([prev[i], prev[i + 1], ring[i + 1]], rng.choice([0xC3B698, 0xBAB09D, 0xD2C4A7]))
        prev = ring
    face(ring, 0xA9A292)
    sign("明理精工 与时偕行", 0, 1.27, 1.405, 10.31, 1.39, 0, "red")
    begin("Wayfinding")
    solid(0, 0, 2.35, 0.52)
    for x in [-1, 1]:
        box(x, 1.31, 0, 0.12, 2.62, 0.15, rail)
    box(0, 1.71, 0, 2.31, 1.34, 0.21, 0x34564F)
    box(0, 2.44, 0, 2.38, 0.07, 0.32, 0xBE8850)
    for i, text in enumerate(["← 精工园", "↖ 图文信息中心", "明理园 →"]):
        sign(text, 0, 2.12 - 0.41 * i, 0.124, 1.92, 0.35, 0, "light")


# Survey coordinates use Y up on the web, and Z up in the editable scene.

survey = json.loads((OUT.parents[1].parent / "src/features/xmut/survey.json").read_text(encoding="utf-8"))
places = []
origins = {}
radii = {}


def patch(x, y, z, w, h, c, kind="wall", ao=1):
    face(
        [
            (x - w / 2, y - h / 2, z),
            (x + w / 2, y - h / 2, z),
            (x + w / 2, y + h / 2, z),
            (x - w / 2, y + h / 2, z),
        ],
        c,
        kind,
        ao,
    )


def world_sign(text, x, y, z, width, height, style="ink"):
    dx, dz = rotate(x, z, offset[2])
    sign(text, offset[0] + dx, y, offset[1] + dz, width, height, offset[2], style)


def cap(rings, h, col):
    loops = [[Vector((x, -z, 0)) for x, z in r] for r in rings]
    v = [p for loop in loops for p in loop]
    for tri in tessellate_polygon(loops):
        a, b, c = [v[j] if isinstance(j, int) else j for j in tri]
        if (b - a).cross(c - a).z < 0:
            b, c = c, b
        face([(p.x, h, -p.y) for p in (a, b, c)], col)


def eave(x, y, width, thickness, rear, front, color, soffit):
    """Three-sided projecting band where the back and ends abut masonry."""
    patch(x, y, front, width, thickness, color)
    a, b = x - width / 2, x + width / 2
    for level, tint, winding in [(y - thickness / 2, soffit, 1), (y + thickness / 2, color, -1)]:
        face([(a, level, rear), (b, level, rear), (b, level, front), (a, level, front)][::winding], tint)


# Front chords of the office outline, shared by the window and slab builders.
OFFICE_FRONT = range(10, 22)


def office_loggia(w, levels, floor):
    """Horizontal ribbons over recessed office glazing, including narrow return chords."""
    global detail
    count = max(1, round(w / 3.02))
    bay = w / count
    height = floor * levels
    for j in range(levels):
        y = j * floor
        # The outer slab faces are connected between chords by office_balconies().
        patch(0, y + 0.39, 0.096, w, 0.78, 0xADADA0)
        patch(0, y + 3.52, 0.099, w, 0.68, 0x5B6362)
        for i in range(count):
            x = bay * (i + 0.5 - count / 2)
            patch(
                x,
                y + 1.96,
                0.132,
                bay - 0.17,
                2.59,
                (0x486260, 0x4E6B71, 0x315060, 0x486167)[(j + 2 * i + int(w)) % 4],
                "glass",
                (0.88, 0.83, 0.44, 0.41),
            )
            patch(x, y + 1.94, 0.196, 0.086, 2.59, alum)
            patch(x, y + 2.68, 0.211, bay - 0.14, 0.059, alum)
            if (j * 5 + i + int(w)) % 9 == 2:
                patch(x - bay * 0.22, y + 2.19, 0.17, bay * 0.38, 0.88, 0x9BADA3, ao=(1, 0.88, 0.57, 0.51))
    for i in range(count):
        box(bay * (i - count / 2), height * 0.5, 0.33, 0.184, height, 0.61, 0xD3D1C4)
    detail = 1
    if w > 5:
        for i in range(count):
            patch(bay * (i + 0.25 - count / 2), height / 2, 0.225, 0.055, height, rail)
    detail = 0


def office_balconies(outline):
    """Continuous fascia around the multi-chord corner, no holes at the mitres."""
    global offset, detail
    offset = (0, 0, 0)
    front = outline[OFFICE_FRONT.start : OFFICE_FRONT.stop + 1]

    def normal(a, b):
        dx, dz = b[0] - a[0], b[1] - a[1]
        length = hypot(dx, dz)
        return dz / length, -dx / length

    normals = [normal(a, b) for a, b in zip(front, front[1:])]
    mitres = []
    for i in range(len(front)):
        a = normals[max(i - 1, 0)]
        b = normals[min(i, len(normals) - 1)]
        d = 1 + a[0] * b[0] + a[1] * b[1]
        mitres.append(((a[0] + b[0]) / d, (a[1] + b[1]) / d))

    def edge(i, depth, y):
        return front[i][0] + depth * mitres[i][0], y, front[i][1] + depth * mitres[i][1]

    def strip(i, y, inner, outer, tint):
        a, b = inner
        c, d = outer
        face([edge(i + 1, a, y + b), edge(i, a, y + b), edge(i, c, y + d), edge(i + 1, c, y + d)], tint)

    for i in range(len(front) - 1):
        if i >= 4:
            x, _, z = edge(i, 0.78, 0)
            post(x, z, 0, 43.28, 0.146, stone, 8)
        left, right = edge(i + 1, 1.235, 0), edge(i, 1.235, 0)
        length = hypot(left[0] - right[0], left[2] - right[2])
        count = max(2, round(length / 1.74))

        def point(u, level):
            return (left[0] + u * (right[0] - left[0]), level, left[2] + u * (right[2] - left[2]))

        for j in range(1, 12):
            y = 3.88 * j
            strip(i, y, (0, -0.13), (1.24, -0.13), 0x9F9E98)
            strip(i, y, (1.24, -0.13), (1.24, 0.38), 0xD7D8D2)
            strip(i, y, (1.24, 0.38), (0, 0.38), 0xCACBCD)
            strip(i, y, (1.21, 0.39), (1.21, 0.71), 0xA7AAA4)
            strip(i, y, (1.23, 1.16), (1.23, 1.25), alum)
            detail = 1
            strip(i, y, (1.23, 0.91), (1.23, 0.954), rail)
            for k in range(count):
                t = k / count
                t2 = t + 0.055 / length
                face([point(t, y + 0.61), point(t2, y + 0.61), point(t2, y + 1.19), point(t, y + 1.19)], rail)
            detail = 0
    for i, step in [(0, -1), (len(front) - 1, 1)]:
        for j in range(1, 12):
            y = 3.88 * j
            face(
                [
                    edge(i, 0, y - 0.13),
                    edge(i, 1.24, y - 0.13),
                    edge(i, 1.24, y + 0.38),
                    edge(i, 0, y + 0.38),
                ][::step],
                stone,
            )


def gallery(w, levels, floor, style):
    """Glazed bays around the lake. Deep fins cast shadows across inset ribbon windows."""
    global detail
    museum = style == "Museum"
    h = levels * floor
    n = max(1, round(w / (3.32 if museum else 3.05)))
    pitch = w / n
    box(0, h - 0.19, 0.41, w + 0.03, 0.39, 1.18, trim)
    box(0, h - 0.5, 0.28, w, 0.16, 0.86, rail)
    # The west wing's gallery gets its own deeper head. Narrow white fins
    # split each curtain-wall bay, terminating above a darker recessed plinth.
    apron = 4.96 if museum else 5.18
    brow = 1.23 if museum else 1.06
    eave(0, apron - 0.17, w + 0.03, 0.31, 0.13, brow, 0xD2CFC1, 0x7B8079)
    eave(0, h - 0.67, w + 0.03, 0.18, 0.15, brow, 0xDFDDCF, 0x847C71)
    for i in range(n + 1):
        x = (i - n / 2) * pitch
        box(x, h / 2, 0.46, 0.34 if museum else 0.29, h, 1.03, stone)
        if i < n:
            centre = x + pitch / 2
            patch(centre, h / 2, 0.21, 0.103, h - 0.62, alum)
            box(centre, (h + apron) / 2 - 0.3, 0.63, 0.174, h - apron - 0.57, 0.93, 0xD8D4C7)
            detail = 1
            for x2 in (centre - 0.27 * pitch, centre + 0.27 * pitch):
                patch(x2, (h + apron) / 2 - 0.3, 0.46, 0.063, h - apron - 0.57, 0x777F7F)
            detail = 0
            for j in range(levels):
                y = j * floor
                shade = (0.47, 0.52, 0.23, 0.19) if not j else (0.85, 0.94, 0.44, 0.36)
                tint = [0x324D5B, 0x3C5666, 0x49626B, 0x2E4857, 0x445D6F][(i + 3 * j + int(13 * w)) % 5]
                patch(x + pitch / 2, y + 1.86, 0.055, pitch - 0.019, 3.72, tint, "glass", shade)
    for j in range(levels):
        y = j * floor
        if j:
            eave(0, y + 0.18, w + 0.06, 0.31, 0.16, 1.13, 0xCBC9BF, 0x87877E)
            patch(0, y - 0.05, 1.03, w, 0.115, 0x575C59)
        else:
            box(0, y + 0.18, 0.28, w, 0.34, 0.55, 0xBABBB5)
        patch(0, y + floor - 0.25, 0.19, w, 0.47, 0x2B4148)
        detail = 1
        for dy in (0.68, 0.89, 1.1, 2.86):
            if j and dy < 2:
                eave(0, y + dy, w + 0.025, 0.083, 0.63, 1.24, alum, 0x6C716C)
            else:
                patch(0, y + dy, 0.43, w, 0.063, alum)
        for i in range(n):
            x = (i + 0.5 - n / 2) * pitch
            if (i + int(y + w)) % 5 == 1 and j:
                patch(x, y + 2.94, 0.116, pitch - 0.34, 1.04, 0xA3ADA7, ao=(0.88, 0.81, 0.46, 0.49))
            for k in [-1, 1]:
                patch(x + k * pitch * 0.26, y + 2.01, 0.156, 0.051, 3.56, alum)
        detail = 0


def lobby(w, name):
    """Tied glass canopy, granite entrance landing and stainless-steel rails."""
    global detail
    box(0, 1.79, 0.98, w, 3.58, 0.23, 0x223843, "glass")
    box(0, 3.59, 2.35, w + 0.96, 0.17, 3.86, 0x648792, "glass")
    box(0, 3.56, 4.25, w + 1, 0.19, 0.17, alum)
    box(0, 4.38, 1.12, w, 1.43, 0.26, 0x35464A)
    world_sign(name, 0, 4.57, 1.29, min(w - 0.3, len(name) * 0.94), 0.78, "light")
    # Seal the recessed door and handles, leaving the stair run open.
    dx, dz = rotate(0, 0.65, offset[2])
    solid(offset[0] + dx, offset[1] + dz, w, 1.30, offset[2])
    for i in range(-3, 4):
        x = i * (w - 0.18) / 6
        box(x, 1.92, 1.14, 0.085, 3.21, 0.09, alum)
        box(x, 3.7, 2.59, 0.09, 0.14, 3.42, alum)
        if i in [-3, -2, 2, 3]:
            # Diagonal stays.
            for k in (-0.026, 0.026):
                face([(x + k, 3.76, 3.9), (x + k, 5.55, 0.76), (x - k, 5.55, 0.76), (x - k, 3.76, 3.9)], rail)
    box(0, 2.79, 1.16, w, 0.099, 0.103, alum)
    for i in range(3):
        box(
            0,
            0.07 + i * 0.078,
            2.94 - i * 0.18,
            w + 1.61 - i * 0.26,
            0.14 + i * 0.12,
            4.21 - i * 0.36,
            0xA7A6A1 if i != 2 else 0xC7BFB4,
        )
    detail = 1
    for side in (-1, 1):
        for dx in (0.14, w / 3 - 0.14, w / 3 + 0.14):
            box(dx * side, 1.49, 1.23, 0.046, 0.93, 0.095, trim)
        for j in range(4):
            box(side * (w / 2 + 0.47), 0.93, 1.51 + j * 0.94, 0.058, 1.04, 0.062, rail)
        for h in (0.69, 1.01, 1.46):
            box(side * (w / 2 + 0.47), h, 2.94, 0.055, 0.049, 3.16, alum)
    detail = 0


def sports_roof(key, w):
    """Two roof profiles visible together in the aerial pass at 00:39."""
    if key == "Gym":
        # The entrance frame projects beyond a shallow, warm metal vault.
        def arch(t):
            return 17.5 + 4.6 * (1 - (2 * t - 1) ** 2), -51.72 * t

        for j in range(22):
            y, z = arch(j / 22)
            h, d = arch((j + 1) / 22)
            for i in range(13):
                left, right = w * (i / 13 - 0.5), w * ((i + 1) / 13 - 0.5)
                face(
                    [(left, y, z), (right, y, z), (right, h, d), (left, h, d)],
                    (0xC0A384, 0xD7C7AB, 0xC8AB8B, 0xE4D4B3)[i % 4],
                )
            for side in (-1, 1):
                dx = side * w / 2
                face([(dx, 16.94, z), (dx, y, z), (dx, h, d), (dx, 16.94, d)][::-side], 0xD3CDBF)
        return
    # The annex keeps its own low roof. Clip the main shell at each chamfer.
    outline = [
        (-43, -9.7),
        (-43, -55.6),
        (-30.4, -66.2),
        (31.4, -66.2),
        (43.4, -56.9),
        (43.4, -10.7),
        (31.7, 0),
        (-31.7, 0),
    ]
    rim = []
    for (x, z), (u, v) in zip(outline, outline[1:] + outline[:1]):
        count = max(1, round(hypot(x - u, z - v) / 13))
        for i in range(count):
            t = i / count
            rim.append((x + t * (u - x), z + t * (v - z)))

    def vertex(i, n):
        x, z = rim[i % len(rim)]
        t = n / 4
        return (x * t, 26.44 - 5.14 * t * t, -33.1 + (z + 33.1) * t)

    for i in range(len(rim)):
        for n in range(4):
            left, right = vertex(i, n), vertex(i + 1, n)
            a, b = vertex(i, n + 1), vertex(i + 1, n + 1)
            colors = (0xB7BCC0, 0x8D989F, 0xCCD1D4, 0xA8B0B7)
            face([left, b, a], colors[(i + n) % 4])
            if n:
                face([left, right, b], colors[(i + n + 2) % 4])


def hall_screen(w, h):
    """Deep folded precast fins over the glass of the sports arena."""
    pitch = w / max(1, round(w / 2.93))
    n = round(w / pitch)
    patch(0, h * 0.5, 0.044, w, h, 0x345366, "glass", (0.34, 0.34, 0.98, 0.88))
    for j in range(1, 9):
        patch(0, j * h / 9, 0.123, w, 0.095, 0x82908C)
    for i in range(n):
        x = (i + 0.5 - n / 2) * pitch
        for dx in (-0.46, 0, 0.46):
            patch(x + dx * pitch, h / 2, 0.155, 0.083, h, rail)
        # Bevel the lower end of each fin, leave a clear strip of curtain wall.
        low = 5.42 + 1.35 * sin(x * 0.093 + offset[2])
        base_ring = [
            (x - 0.68, low, 0.2),
            (x + 0.56, low, 0.2),
            (x + 0.31, low + 0.71, 1.53),
            (x - 0.29, low + 1.26, 2.02),
        ]
        top_ring = [(u, h + 0.48, z) for u, _, z in base_ring]
        for k, col in [(1, 0xA38D74), (2, 0xD5C3A4), (3, 0xEFE1C4), (0, 0xB9A687)]:
            face(
                [base_ring[k], base_ring[k - 1], top_ring[k - 1], top_ring[k]], col, ao=(0.74, 0.76, 1, 0.98)
            )
        face(base_ring, 0x99866A)
        face(top_ring[::-1], 0xDDD1BD)
    box(0, h, 0.49, w, 0.8, 1.07, 0xD8C6A8)


def mingli_front(w, h, levels):
    """Grey tiled twin wings with narrow pilasters and white stair screens."""
    global detail
    left = offset[0] < 130
    dark_tile = 0x777773
    patch(0, h / 2, 0.04, w, h, dark_tile, ao=(0.69, 0.63, 1, 1))
    count = max(3, round(w / 4.07))
    pitch = w / count
    for j in range(levels):
        y = j * h / levels
        patch(0, y + 0.31, 0.14, w, 0.21, 0x85837C)
        for i in range(count):
            x = (i + 0.5 - count / 2) * pitch
            if j == levels - 1 and w > 23 and i not in [0, count - 1]:
                patch(x, y + 2.22, 0.12, pitch - 0.29, 1.41, 0x32474A)
                continue
            gw = pitch * 0.74
            patch(x, y + 1.91, 0.135, gw + 0.19, 2.21, 0xCDD1CC)
            patch(
                x,
                y + 1.91,
                0.16,
                gw,
                2.05,
                [0x375261, 0x304752, 0x446173][(i + 2 * j) % 3],
                "glass",
                (0.87, 0.8, 0.54, 0.4),
            )
            patch(x, y + 2.48, 0.196, gw, 0.072, alum)
            for u in (-0.185, 0.185):
                patch(x + u * gw, y + 1.91, 0.212, 0.066, 2.06, alum)
            detail = 1
            if (j * 2 + i) % 4 == 0:
                box(x + gw * 0.27, y + 0.6, 0.36, 0.96, 0.55, 0.45, 0xBBBAB4)
                patch(x + gw * 0.27, y + 0.6, 0.602, 0.68, 0.38, 0x646966)
            detail = 0
    if w > 23:
        wing = 1 if left else -1
        u = wing * (w * 0.34)
        patch(u, h * 0.435, 0.28, 6.46, h * 0.846, 0x42535A, "glass")
        for i in range(-3, 4):
            box(u + i * 1.02, h * 0.438, 0.46, 0.21, h * 0.87, 0.86, trim)
        for j in range(1, levels):
            box(u, j * 3.88, 0.62, 7.16, 0.18, 0.49, stone)
            # Stepped stair landings seen through the fins of the glazed bay.
            patch(u, (j - 0.5) * 3.88, 0.29, 6.39, 0.39, 0x31464E)
            detail = 1
            for k in range(3):
                patch(u, j * 3.88 - 0.36 - 0.18 * k, 0.33, 6.39, 0.065, alum)
            detail = 0
        eave(u, h * 0.87, 7.16, 0.23, 0.22, 1.11, trim, base)
        box(-wing * (w / 2 - 0.53), h * 0.5, 0.31, 1.05, h, 0.75, 0x425E67, "glass")
        box(0, h - 0.34, 0.27, w, 0.75, 0.75, 0x8D8B81)


def creative_brow(w, h):
    """A cantilevered red frame around folded sheets of blue glass."""
    patch(0, h * 0.5, 0.07, w, h, 0x4B5559)
    for s in [-1, 1]:
        box(s * (w / 2 - 0.57), h * 0.61, 1.3, 1.14, h * 0.8, 2.74, 0x813E34)
    for y in (h * 0.256, h - 0.52):
        box(0, y, 1.38, w, 1.15, 3.08, 0x953B2D)
    n = max(2, round((w - 2.2) / 1.26))
    for i in range(n):
        x = 1.1 - w * 0.5 + (w - 2.2) * i / n
        u = x + (w - 2.2) / n
        y = h * 0.27
        face(
            [(x, y, 0.91), (u, y, 1.49), (u, h, 2.39), (x, h, 1.81)], 0x345A70, "glass", (0.91, 0.62, 0.71, 1)
        )
        face([(u, y, 1.49), (u, y, 0.91), (u, h, 1.81), (u, h, 2.39)], 0x243E4C)
    for i in range(max(1, int(w / 11))):
        x = (i + 0.5) * w / max(1, int(w / 11)) - w * 0.5
        # Sloping top of support remains behind the edge of the cantilever.
        face(
            [(x - 0.43, 0, 0.11), (x + 0.43, 0, 0.11), (x + 2.27, 5.13, 2.49), (x + 1.41, 5.13, 2.49)],
            0xB7B8B5,
        )


def edge_modules(w, levels, floor, style, palette):
    """Bays share a small palette. Folded reveals and exterior walkways keep parallax at eye height."""
    global detail
    H = levels * floor
    glazed = style in ["Office", "Museum", "Library", "Arena", "Gym", "Atrium", "Arts", "Auditorium", "Tower"]
    dorm = style in ["Dorm", "Boxue", "NorthDorm", "Residence", "Third"]
    study = style in ["Class", "ClassSouth", "NorthClass", "Creative"]
    laboratory = style in ("Lab", "LabNorth", "LabWest", "Yifu")
    canteen = style in ("Food", "BoxueFood")
    wall, spandrel = palette
    patch(0, H / 2 - 0.2, 0, w, H + 0.4, wall, ao=(0.54, 0.54, 1, 1))
    if style == "Arena":
        hall_screen(w, H)
        return
    if style == "Arts" and w > 15:
        # Horizontal recessed clerestory and a broad glazed entrance, not a tower facade.
        patch(0, H * 0.5, 0.09, w, H, 0xDBDBD4)
        front = sin(offset[2]) > 0.4 and cos(offset[2]) > 0.4
        opening = w * (0.56 if front else 0.71)
        for y, h in [(3.05, 5.8), (9.14, 3.91)]:
            patch(0, y, 0.15, opening, h, 0x21323A)
            patch(0, y, 0.18, opening - 0.42, h - 0.54, 0x334F61, "glass", (0.45, 0.45, 0.98, 0.98))
            count = round(opening / 2.5)
            for k in range(1, count):
                patch(opening * (k / count - 0.5), y, 0.21, 0.092, h, 0x647276)
        for side in [-1, 1]:
            for j in range(3):
                for k in range(min(4, max(0, int(((w - opening) * 0.5 - 0.94) / 1.17)))):
                    patch(
                        side * (opening * 0.5 + 1.8 + k * 1.17), 8.54 + j * 1.39, 0.18, 0.72, 0.64, 0x505755
                    )
        box(0, H, 0.21, w + 0.15, 0.49, 0.83, trim)
        return
    if style == "Class" and cos(offset[2]) < -0.52 and sin(offset[2]) < -0.45 and w > 7:
        mingli_front(w, H, levels)
        return
    if style == "Creative" and w > 19 and cos(offset[2]) > 0.47:
        creative_brow(w, H)
        return
    # The short chords of Jinggong 9 face the circular courtyard. Carry the
    # window heads through those bends instead of treating them as end walls.
    curved = style == "LabWest" and -185 < offset[0] < -158 and 196 < offset[1] < 223
    if laboratory and (w > 7.6 or curved):
        # Continuous blue ribbon glazing, interrupted by projecting stair bays.
        # Each floor needs only one glass strip. Narrow mullions are near-only.
        blue = {"Lab": 0x396177, "LabNorth": 0x446578, "LabWest": 0x355872, "Yifu": 0x45666E}[style]
        bay_width = {"Lab": 3.72, "LabNorth": 3.35, "LabWest": 4.06, "Yifu": 3.62}[style]
        bays = max(2, round(w / bay_width))
        pitch = (w - 0.5) / bays
        has_sills = w > 21
        box(0, H - 0.17, 0.59, w, 0.51, 1.53, trim)
        for j in range(levels):
            y = j * floor
            glass_h = (2.18 if style == "LabNorth" else 2.48) if j else 2.84
            centre = y + 2.01
            patch(0, centre, 0.054, w - 0.39, glass_h + 0.19, rail)
            patch(0, centre, 0.096, w - 0.55, glass_h, blue, "glass", (0.9, 1, 0.54, 0.49))
            patch(0, y + 0.23, 0.19, w, 0.46, spandrel, ao=(0.72, 0.74, 0.94, 1))
            patch(0, centre + 0.62, 0.132, w - 0.42, 0.081, alum)
            if has_sills and j:
                # The underside is visible from the street, the rear is embedded.
                depth = 0.78 if style == "LabNorth" else 0.49
                patch(0, y + 0.6, depth, w - 0.18, 0.17, trim)
                u = w / 2 - 0.09
                for dy, col in ((0.515, grey), (0.685, trim)):
                    lip = [(-u, y + dy, 0), (u, y + dy, 0), (u, y + dy, depth), (-u, y + dy, depth)]
                    face(lip if col == grey else lip[::-1], col)
            # Deep heads over the northern ribbon windows and narrow vents
            # under the clerestories of the western workshop wings.
            if style == "LabNorth" and has_sills:
                eave(0, y + 3.46, w, 0.14, 0.08, 0.81, stone, 0x807D78)
            detail = 1
            if style == "LabWest" and w > 14:
                for dy in (0.87, 1.08):
                    patch(0, centre + dy, 0.161, w - 0.48, 0.065, alum)
            for i in range(bays):
                x = (i + 0.5 - bays / 2) * pitch
                patch(x, centre, 0.151, 0.069, glass_h, alum)
                if (i * 3 + j + int(w)) % 7 == 1:
                    patch(
                        x + pitch * 0.24,
                        centre + 0.51,
                        0.118,
                        pitch * 0.42,
                        1.41,
                        0x899591,
                        ao=(0.96, 0.9, 0.48, 0.42),
                    )
            detail = 0
        for i in range(bays + 1):
            x = (i - bays / 2) * pitch
            if i in (0, bays) or (i % 4 == 0 and has_sills):
                box(x, H / 2, 0.17, 0.46, H, 0.57, spandrel)
            else:
                patch(x, H / 2, 0.16, 0.11, H, alum)
        return
    if w < 2.48:
        return
    if style == "Library" and offset[0] > 86 and sin(offset[2]) > 0 and w > 14:
        # Lake-facing reading wing: two deep shadow bands, recessed glass and a pale projecting rim.
        for i in range(3):
            y = i * 5.44
            patch(0, y + 2.72, 0.076, w, 5.33, 0x345D6A, "glass", (0.78, 0.88, 0.44, 0.37))
            box(0, y + 0.42, 0.86, w + 0.03, 0.87, 1.77, 0xCBD1CD)
            patch(0, y + 3.74, 0.19, w, 0.11, alum)
            for j in range(1, int(w / 1.61)):
                patch(-w / 2 + 1.61 * j, y + 2.81, 0.22, 0.081, 5.39, alum)
        box(0, 17.41, 0.65, w + 0.04, 2.98, 1.41, 0xC4CCC7)
        for j in range(8):
            patch(0, 16.22 + j * 0.346, 1.39, w, 0.072, base)
        box(0, 19.16, 0.72, w + 1.6, 0.78, 2.61, trim)
        for side in [-1, 1]:
            box(side * w * 0.494, 9.63, 1.19, 1.07, 19.32, 1.72, stone)
        return
    if style == "Gym":
        if abs(sin(offset[2] - 0.754)) > 0.7 and w > 20:
            for j in range(3):
                patch(0, 3.55 + 4.75 * j, 0.09, w - 0.83, 2.53, 0x3B657A, "glass")
                box(0, 2.1 + 4.75 * j, 0.22, w, 0.34, 0.52, trim)
                for i in range(1, int(w / 2.1)):
                    patch(-w / 2 + i * 2.1, 3.55 + 4.75 * j, 0.16, 0.092, 2.54, alum)
            return
        if w < 20:
            return
        opening = w * 0.63
        h = H * 0.76
        patch(0, h / 2, 0.076, opening, h, 0x416579, "glass", (0.22, 0.25, 0.83, 1))
        bays = round(opening / 2.45)
        for i in range(bays + 1):
            patch(opening * (i / bays - 0.5), h / 2, 0.13, 0.08, h, 0x394949)
        for i in range(1, 6):
            patch(0, h * i / 6, 0.15, opening, 0.08, 0x394949)
        for side in (-1, 1):
            box(side * (opening / 2 + 0.58), h / 2, 0.36, 1.16, h, 0.85, wall)
        box(0, (h + H) / 2, 0.36, opening + 2.32, H - h, 0.85, wall)
        box(0, h - 0.07, 0.45, opening, 0.14, 0.76, base)
        # Stone joints follow the reveals, without crossing the recessed glass.
        eave(0, h + 0.17, opening + 2.32, 0.21, 0.76, 1.04, stone, base)
        detail = 1
        for side in (-1, 1):
            for i in range(1, 13):
                patch(side * (opening / 2 + 0.58), h * i / 12, 0.79, 1.16, 0.032, base)
        for j in range(1, 4):
            patch(0, h + (H - h) * j / 4, 0.79, opening + 2.32, 0.038, base)
        for i in range(bays):
            x = opening * ((i + 0.5) / bays - 0.5)
            patch(x, h * 0.68, 0.165, 0.044, h * 0.63, rail)
        detail = 0
        return
    # Keep the blank stair end walls and the slim window strip of the older
    # residences. The long sides have alternating solid and open balcony bays.
    if style in ("Dorm", "NorthDorm", "Boxue") and 6.6 <= w <= 20.6:
        tint, opening = {"Dorm": (0x968F89, 1.16), "NorthDorm": (0xA6A19A, 1.44), "Boxue": (0xADA498, 1.62)}[
            style
        ]
        patch(0, H / 2, 0.025, w, H, tint, ao=(0.67, 0.57, 1, 1))
        x = 0.31 * w
        if style == "Boxue":
            patch(x, H / 2, 0.051, opening + 0.51, H, 0x79746D)
        for j in range(levels):
            y = (j + 0.52) * floor
            patch(x, y, 0.079, opening, 1.42, dark, "glass")
            patch(x, y + 0.74, 0.14, opening + 0.29, 0.18, spandrel)
            detail = 1
            patch(x, y, 0.098, 0.061, 1.42, alum)
            patch(x, y + 0.36, 0.101, opening, 0.064, alum)
            detail = 0
        box(w * 0.19, H / 2, 0.12, 0.14, H, 0.18, grey)
        return
    if w < 6.6 and not glazed:
        if w > 2.4:
            patch(0, H * 0.51, 0.06, 1, H * 0.88, 0x435967, "glass")
        return
    if (
        style in ["Museum", "Library"]
        and hypot(offset[0], offset[1]) < 65
        and sin(offset[2]) * offset[0] + cos(offset[2]) * offset[1] < -33
    ):
        gallery(w, levels, floor, style)
        return
    span = 2.45 if glazed else 4.18 if laboratory or study or canteen else 3.85
    n = max(1, round(w / span))
    q = (w - 0.32) / n
    # Projecting cornice, sill and alternating pale/charcoal spandrels.
    if laboratory or study or canteen:
        box(0, H - 0.16, 0.65, w, 0.55 if laboratory else 0.34, 1.8, trim)
    else:
        box(0, H - 0.15, 0.08, w, 0.35, 0.47, trim if dorm else alum)
    if glazed:
        patch(
            0,
            H * 0.49,
            0.035,
            w - 0.12,
            H * 0.96,
            0x314E65 if style != "Library" else 0x365C68,
            "glass",
            (0.55, 0.57, 1, 0.98),
        )
        for j in range(levels):
            y = j * floor
            patch(0, y + 0.29, 0.38, w, 0.55, spandrel, ao=(0.86, 0.85, 1, 1))
            patch(0, y + floor - 0.28, 0.08, w - 0.1, 0.5, dark)
        for i in range(n + 1):
            x = (i - n / 2) * q
            fin = style in ["Library", "Office"]
            box(x, H / 2, 0.29 if fin else 0.14, 0.29 if fin else 0.16, H, 0.78 if fin else 0.32, trim)
        if w >= 5:
            detail = 1
            # Occasionally lowered blinds, distinct interior floors and narrow reveals.
            for i in range(n):
                if (i + int(w)) % 4 == 0:
                    for j in range(1, levels, 3):
                        patch(
                            (i + 0.5 - n / 2) * q,
                            (j + 0.68) * floor,
                            0.111,
                            q - 0.27,
                            1.25,
                            0x708088,
                            ao=(0.58, 0.58, 0.82, 0.82),
                        )
            for j in range(levels):
                patch(0, j * floor + floor * 0.72, 0.16, w - 0.12, 0.093, alum)
            detail = 0
        return
    balcony = dorm or (study and w > 21)
    if balcony:
        # Occlusion at the rear of the open gallery is baked into the strip.
        patch(0, H * 0.5, 0.033, w - 0.08, H, 0x636464, ao=(0.5, 0.48, 0.82, 0.84))
    if canteen and w > 18:
        box(0, floor + 0.21, 0.93, w, 0.69, 2.07, trim)
        patch(0, floor - 0.052, 1.981, w, 0.108, 0xA3947C if style == "BoxueFood" else 0x737C75)
        eave(0, 2 * floor - 0.05, w, 0.11, 0.18, 1.79, stone, 0x837E76)
        box(0, floor * 2 + 0.45, 1.78, w, 0.26, 0.39, trim)
        for i in range(n + 1):
            x = (i - n / 2) * q
            box(x, floor * 2 + 0.42, 0.86, 0.27, 0.28, 1.89, trim)
            box(x, floor * 0.5, 0.29, 0.32, floor, 0.66, trim)
            # Recessed upper dining room behind a white pergola.
            box(x, 1.6 * floor, 1.78, 0.21, floor * 1.04, 0.28, trim)
        detail = 1
        for k in range(4):
            box(0, 2 * floor + 0.58, 0.33 + k * 0.38, w, 0.13, 0.099, alum)
        detail = 0
    for j in range(levels):
        y = j * floor
        if balcony:
            patch(0, y + 0.16, 1.27, w, 0.33, spandrel)
            face(
                [
                    (-w / 2, y + 0.29, 0),
                    (-w / 2, y + 0.29, 1.28),
                    (w / 2, y + 0.29, 1.28),
                    (w / 2, y + 0.29, 0),
                ],
                spandrel,
            )
            patch(0, y + floor - 0.31, 0.05, w - 0.18, 0.58, base)
            if j:
                parapet = {
                    "NorthClass": 0.76,
                    "ClassSouth": 0.51,
                    "Creative": 0.38,
                    "Boxue": 0.57,
                    "NorthDorm": 0.44,
                }.get(style, 0.29)
                patch(0, y + 0.26 + parapet / 2, 1.26, w, parapet, spandrel, ao=(0.83, 0.85, 1, 1))
                detail = 1
                for dy in (0.72, 0.94, 1.15):
                    if dy > 0.26 + parapet:
                        patch(0, y + dy, 1.24, w, 0.042, alum)
                # Shaded underside visible from the path at ground level.
                face(
                    [
                        (-w / 2, y + 0.027, 0),
                        (w / 2, y + 0.027, 0),
                        (w / 2, y + 0.027, 1.26),
                        (-w / 2, y + 0.027, 1.26),
                    ],
                    grey,
                    ao=(0.33, 0.33, 0.72, 0.72),
                )
                detail = 0
                patch(0, y + 1.32, 1.24, w, 0.085, alum)
        elif laboratory:
            patch(0, y + 0.24, 0.17, w, 0.42, spandrel, ao=(0.81, 0.83, 1, 1))
        elif w > 8:
            patch(0, y + 0.65, 0.26, w, 0.17, alum)
        for i in range(n):
            x = (i + 0.5 - n / 2) * q
            col = rng.choice([0x334756, 0x4D6271, 0x425766, 0x536D7A, 0x2F414D])
            width = q * (0.72 if dorm else 0.89 if laboratory or canteen else 0.77)
            height = floor * (0.76 if canteen else 0.71 if balcony or j == 0 else 0.54)
            center = y + floor * (0.46 if balcony else 0.52)
            if not balcony:
                patch(x, center, 0.072, width + 0.16, height + 0.16, alum)
            if dorm and j and style not in ("Residence", "Third"):
                side = -1 if (i + j) % 2 else 1
                panel = {"Dorm": 0x918E88, "NorthDorm": 0xA6A399, "Boxue": 0xA2998B}[style]
                ax = x + side * q * 0.235
                patch(ax, y + 0.91, 1.39, q * 0.51, 1.12, panel, ao=(0.71, 0.78, 1, 1))
                if j <= 2:
                    detail = 1
                    patch(ax, y + 1.438, 1.414, q * 0.53, 0.094, stone)
                    detail = 0
            patch(
                x,
                center,
                0.10,
                width,
                height,
                col,
                "glass",
                (0.46, 0.50, 0.16, 0.12) if balcony else (0.91, 1, 0.61, 0.55),
            )
            detail = 1
            patch(x, center, 0.128, 0.075, height, alum)
            patch(x, center + 0.21 * height, 0.129, width, 0.069, alum)
            if study and w > 23 and j and (i + 2 * j + int(w)) % 3 == 1:
                patch(
                    x - width * 0.24,
                    center + height * 0.04,
                    0.171,
                    width * 0.43,
                    height * 0.89,
                    0xA4A6A0,
                    ao=(0.83, 0.64, 0.36, 0.39),
                )
            if (study or dorm) and w > 15 and j and i % 3 == 0:
                patch(x, center - height * 0.5, 0.24, width + 0.12, 0.12, grey)
            if j > 0 and rng.random() < (0.35 if dorm else 0.14) and not (study or laboratory):
                ax = x + 0.27 * q
                patch(ax, y + 0.56, 0.60, 0.82, 0.55, alum)
                patch(ax, y + 0.56, 0.62, 0.54, 0.38, rail)
            if balcony and j:
                patch(x, y + 0.93, 1.27, 0.059, 0.79, alum)
            detail = 0
    if balcony:
        for i in range(n + 1):
            x = (i - n / 2) * q
            if study:
                if i % 2 == 0 or i == n:
                    post(x, 1.27, 0, H, 0.265, trim, 8)
            elif i % 2 == 0 or i == n or style in ("Residence", "Third"):
                box(x, H / 2, 0.69, 0.37, H, 1.29, spandrel)
        if dorm and style not in ("Residence", "Third"):
            box(0, H - 0.77, 0.71, w, 1.64, 1.4, spandrel)
            box(0, H + 0.53, 1.27, w, 0.21, 0.29, trim)
            for side in (-1, 1):
                box(side * (w / 2 - 0.21), H / 2 + 0.31, 0.69, 0.53, H + 0.62, 1.51, trim)
    elif w > 13:
        for i in range(0, n + 1, 3):
            box((i - n / 2) * q, H / 2, 0.12, 0.42, H, 0.31, spandrel)


def polygon_building(site):
    global offset
    key = site["kit"]
    begin(key)
    loops = [site["outline"]] + site["holes"]
    fh = 3.28 if key in ["Dorm", "NorthDorm", "Boxue", "Residence", "Third"] else 3.88
    if key in ["Gym", "Arena", "Arts"]:
        fh = 4.25
    levels = site["floors"]
    h = levels * fh
    cap(loops, h, 0x898E8D)
    palette = (0xB7B7AC, 0xE4E2DA)
    if key in ["Class", "ClassSouth", "NorthClass", "Atrium", "Creative"]:
        palette = (0xB0AAA1, 0xE3E0D7)
    if key in ["Lab", "LabNorth", "LabWest", "Yifu"]:
        palette = (0xB6B7B8, 0xE3E0D8)
    longest = 0
    for loop in loops:
        for index, ((x, z), (u, v)) in enumerate(zip(loop, loop[1:] + loop[:1])):
            width = hypot(x - u, z - v)
            offset = ((x + u) * 0.5, (z + v) * 0.5, atan2(v - z, x - u))
            if key == "Library" and 46 < offset[0] < 81 and offset[1] > -32 and cos(offset[2]) > -0.25:
                continue  # Replaced by the projecting glazed hall in landmarks().
            if key == "Atrium" and hypot(offset[0] - 130, offset[1] - 117) < 6.4:
                continue
            if key == "Office" and loop is loops[0] and index in OFFICE_FRONT:
                patch(0, h / 2 - 0.2, 0, width, h + 0.4, palette[0], ao=(0.54, 0.54, 1, 1))
                office_loggia(width, levels, fh)
            else:
                edge_modules(width, levels, fh, key, palette)
            if loop is loops[0] and width > longest:
                longest = width
                entry = offset
    offset = entry
    if (
        longest > 18
        and site["name"]
        and key not in ["Office", "Library", "Tower", "Atrium", "Arena", "Gym", "Arts", "Residence"]
    ):
        width = min(13, longest * 0.68)
        box(0, 3.54, 1.92, width, 0.23, 4.18, rail)
        fascia = {
            "ClassSouth": 0x615A51,
            "NorthClass": 0x596563,
            "LabWest": 0x465A64,
            "LabNorth": 0x434D53,
            "Boxue": 0x65594F,
            "BoxueFood": 0x685B4D,
            "Food": 0x506159,
        }.get(key, 0x495457)
        box(0, 3.85, 3.93, width, 0.82, 0.21, fascia)
        if key.startswith(("Lab", "Class", "NorthClass")):
            eave(0, 4.29, width, 0.078, 3.72, 4.12, alum, rail)
        world_sign(site["name"], 0, 3.84, 4.065, min(width - 0.5, len(site["name"]) * 0.75), 0.70, "light")
        setback = 2.12 if key in ("Boxue", "LabWest") else 3.51
        for s in [-1, 1]:
            box(s * (width / 2 - 0.58), 1.75, setback, 0.31, 3.5, 0.31, trim)
            dx, dz = rotate(s * (width / 2 - 0.58), setback, offset[2])
            solid(dx + offset[0], dz + offset[1], 0.31, 0.31)
        if key.startswith(("Class", "NorthClass", "Lab", "Dorm", "Boxue")):
            for k in range(3):
                box(
                    0,
                    0.068 + 0.039 * k,
                    3.27 - 0.17 * k,
                    width - 0.14 - 0.36 * k,
                    0.128 + 0.076 * k,
                    4.6 - 0.34 * k,
                    0xBCB7AF,
                )
            for k in range(-4, 5):
                box(k * (width - 0.5) / 9, 3.37, 2.45, 0.081, 0.09, 2.83, alum)
            for side in [-1, 1]:
                box(side * 4.03, 1.77, 1.34, 1.67, 3.51, 0.35, 0x655D55)
                for dx in (-0.5, 0, 0.5):
                    patch(side * 4.03 + dx, 1.77, 1.54, 0.028, 3.41, 0xBBAE98)
                box(side * 4.03, 2.58, 1.61, 0.19, 0.65, 0.14, trim)
        if key in ["Food", "BoxueFood"]:
            # Glazed dining entrance, with a clerestory and a deep soffit.
            patch(0, 1.71, 0.91, 10.46, 3.39, 0x304A50, "glass", (0.76, 0.69, 0.23, 0.22))
            for i in range(-5, 6):
                patch(i * 1.04, 1.71, 0.961, 0.09, 3.4, alum)
            patch(0, 2.74, 0.973, 10.48, 0.08, alum)
            patch(0, 1.15, 0.973, 10.48, 0.109, 0xC2D1C9)
            patch(0, 0.13, 0.975, 10.48, 0.21, rail)
            for k in (-2, 0, 2):
                for side in (-1, 1):
                    box(k * 1.04 + side * 0.14, 1.31, 1.01, 0.048, 1.12, 0.054, trim)
            for i in range(-3, 4):
                box(i * 1.67, 3.39, 2.52, 0.092, 0.14, 2.9, trim)
            u, v = rotate(0, 0.43, offset[2])
            solid(offset[0] + u, offset[1] + v, 10.46, 1.03, offset[2])
        if key.startswith("Lab") or key in ["Class", "NorthClass", "ClassSouth"]:
            # Keep the stair tower outside the main entrance on shorter fronts.
            cx = -longest * 0.32 if longest > 28 else -longest / 2 + 2.1
            box(cx, h / 2, 1.25, 4.1, h + 2.1, 1.5, grey)
            patch(cx, h / 2 + 0.65, 2.03, 3.57, h + 0.55, 0x284C65, "glass")
            for j in range(levels):
                patch(cx, fh * j + 0.2, 2.08, 3.57, 0.13, trim)
                # Spandrels at half-landings, behind the outer mullions.
                patch(cx, fh * (j + 0.51), 2.06, 3.57, 0.44, 0x3E535C, ao=(0.49, 0.49, 1, 1))
                if key in ("NorthClass", "ClassSouth"):
                    eave(cx, fh * (j + 0.54), 3.54, 0.127, 2.06, 2.43, stone, base)
                elif key in ("LabWest", "LabNorth"):
                    for dy in (0.64, 0.79, 0.94):
                        patch(cx, fh * j + dy, 2.15, 3.54, 0.072, alum)
            for dx in (-1, 1):
                box(cx + dx * 1.9, h / 2, 1.97, 0.31, h + 2.1, 0.63, trim)
                patch(cx + dx * 0.62, h / 2 + 0.58, 2.12, 0.084, h + 0.56, alum)
            box(cx, h + 1.08, 1.37, 4.79, 0.31, 2.81, trim)
            u, v = rotate(cx, 1.1, offset[2])
            solid(offset[0] + u, offset[1] + v, 4.1, 2.26, offset[2])
        if key.startswith(("Class", "NorthClass", "Lab", "Dorm", "Boxue", "NorthDorm")):
            # Contrasting glazed entrance bay and paired stainless door pulls.
            box(0, 1.71, 1.31, 5.74, 3.45, 0.39, 0x324950, "glass")
            for i in range(-3, 4):
                patch(i * 0.93, 1.68, 1.53, 0.075, 3.3, alum)
            patch(0, 2.76, 1.54, 5.72, 0.1, alum)
            for x in (-0.15, 0.15):
                box(x, 1.4, 1.59, 0.044, 1.01, 0.062, trim)
            u, v = rotate(0, 0.81, offset[2])
            solid(offset[0] + u, offset[1] + v, 5.74, 1.59, offset[2])
    if longest > 24 and key not in ["Arts", "Arena", "Gym", "Library", "Residence", "Tower"]:
        box(0, h + 0.65, -3.55, 8, 1.3, 4.5, 0xB1B4AD)
        for i in [-1, 1]:
            box(i * 2.4, h + 1.47, -3.5, 1.55, 0.36, 2.12, rail)
    offset = (0, 0, 0)


def tower():
    global offset, detail
    begin("Tower")
    # Roadside podium has a recessed portico facing the long pool.
    offset = (229.23, 11, -1.717)
    for i in range(-5, 6):
        box(i * 5.32, 5.88, 24.4, 0.96, 11.76, 1.04, 0x747B79)
        box(i * 5.32, 11.81, 20.2, 0.96, 0.56, 10.2, 0x858887)
        dx, dz = rotate(i * 5.32, 24.4, offset[2])
        solid(offset[0] + dx, offset[1] + dz, 1.04, 1.04)
    for h in (4.1, 11.9):
        box(0, h, 24.4, 56, 0.5, 1.13, base)
    box(0, 10.48, 25.28, 14.5, 2.6, 0.55, 0x414B56)
    world_sign("综合楼", 0, 10.49, 25.61, 8.6, 2, "light")
    box(0, 4.48, 25, 21, 0.24, 5.5, 0x5E7074)
    for x in range(-10, 11, 2):
        box(x, 4.73, 25, 0.12, 0.25, 5.61, alum)
        patch(x, 2.04, 22.39, 1.89, 3.95, 0x2F4655, "glass")
        patch(x, 2.01, 22.46, 0.09, 4, alum)
    # A deep window rhythm on the broad faces, an offset glass spine on the short ones.
    for side in [0, pi]:
        offset = (231, 6, -1.717 + side)
        box(0, 42, 0, 39, 62, 23, 0xE7E6DC)
        for j in range(16):
            y = 13.62 + j * 3.26
            for i in range(10):
                x = (i - 4.5) * 3.55
                patch(x, y, 11.53, 2.65, 1.81, 0x707A7C)
                patch(x, y + 0.025, 11.56, 2.48, 1.58, rng.choice([0x273A4B, 0x425363, 0x344F66]), "glass")
                detail = 1
                for s in [-1, 1]:
                    patch(x + s * 0.45, y, 11.58, 0.064, 1.65, alum)
                box(x, y - 0.87, 11.64, 2.66, 0.09, 0.36, alum)
                detail = 0
        for i in range(8):
            patch((i - 3.5) * 4.31, 68.36, 11.54, 3.73, 6.18, 0x2C4A62, "glass")
        for h in [66.65, 68.43, 70.13]:
            patch(0, h, 11.61, 34, 0.11, alum)
        box(0, 75.5, -2, 40, 5.08, 17, 0x3B586E, "glass")
        for k in range(-13, 14):
            box(k * 1.45, 75.72, 6.6, 0.105, 5.48, 0.26, rail)
        offset = (231, 6, -0.146 + side)
        box(0, 40, 19.53, 22, 58, 0.65, 0xE9E7DC)
        box(-4.61, 39, 20.1, 10.7, 55, 1.15, 0x355368, "glass")
        for i in range(5):
            box(-9.5 + 2.4 * i, 39, 20.71, 0.11, 55, 0.23, rail)
        for i in range(17):
            box(-4.61, 12 + 3.26 * i, 20.74, 10.6, 0.18, 0.16, rail)
        box(6.54, 44, 20.62, 9.3, 67.7, 1.78, trim)
        box(-10.38, 44, 20.35, 1.52, 67.7, 1.61, stone)
        box(-4, 77, 20, 13, 1.88, 1.95, stone)
        if side == 0:
            world_sign("厦门理工", 6.5, 71.5, 21.57, 5.1, 5.1, "seal")
            for i, ch in enumerate("厦门理工学院"):
                world_sign(ch, 6.5, 63.5 - i * 6.64, 21.57, 3.47, 3.73, "red")


def library_canopy():
    """Solid crescent roof with a skylight above the main stairs."""
    global offset
    offset = (0, 0, 0)

    def vertex(a, r, h):
        return (sin(a) * r, h, -cos(a) * r)

    def slab(a, b, r1, r2, s1, s2, y, h):
        ring = [(a, r1), (a, r2), (b, s2), (b, s1)]
        lower = [vertex(t, r, y) for t, r in ring]
        upper = [vertex(t, r, y + h) for t, r in ring]
        face(lower, 0xC9BAA4)
        face(upper[::-1], 0xDBDAD2)
        for k in (1, 3):
            j = (k + 1) % 4
            face([lower[j], lower[k], upper[k], upper[j]], trim)

    centre, radius = -0.183, 0.145
    angles = [-1.18 + i * 0.0426 for i in range(20)] + [centre - radius * cos(i * pi / 20) for i in range(21)]
    angles += [0.003 + i * 0.0428 for i in range(23)]
    for a, b in zip(angles, angles[1:]):
        if a >= centre - radius and b <= centre + radius:
            da, db = [5.35 * max(0, 1 - ((t - centre) / radius) ** 2) ** 0.5 for t in [a, b]]
            slab(a, b, 47.75, 54.3 - da, 47.75, 54.3 - db, 20.92, 0.69)
            slab(a, b, 54.3 + da, 61.2, 54.3 + db, 61.2, 20.92, 0.69)
        else:
            slab(a, b, 47.75, 61.2, 47.75, 61.2, 20.92, 0.69)
        slab(a, b, 47.56, 47.92, 47.56, 47.92, 21.49, 0.22)
        # Recessed drip return and a shadow line under the curved leading edge.
        face(
            [
                vertex(a, 47.69, 20.91),
                vertex(b, 47.69, 20.91),
                vertex(b, 47.69, 21.03),
                vertex(a, 47.69, 21.03),
            ],
            0x706D62,
        )
        face(
            [
                vertex(a, 47.69, 20.91),
                vertex(a, 48.15, 20.91),
                vertex(b, 48.15, 20.91),
                vertex(b, 47.69, 20.91),
            ],
            0xC2B5A3,
        )
    # Columns below the open oculus, with a clear central line of travel.
    for a in (-0.42, -0.316, -0.061, 0.024):
        for r in (49.05, 59.5):
            x, _, z = vertex(a, r, 0)
            post(x, z, 0, 20.96, 0.76, 0xEEE0C9, 16)
            # Granite collars stay within the existing post footprint.
            post(x, z, 2.51, 3.02, 0.773, 0x9B9181, 16)
            post(x, z, 3.02, 3.10, 0.781, 0xD9C8B1, 16, 0.765)
            post(x, z, 20.46, 20.94, 0.79, 0xC4BDAA, 16, 0.92)
            solid(x, z, 1.52, 1.52)
    for i in range(25):
        a = -1.153 + i * 0.082
        if -0.455 < a < 0.04:
            continue
        x, _, z = vertex(a, 51.8, 0)
        post(x, z, 15.4 if a < 0 else 19.32, 20.94, 0.201, stone, 8)


def raised_lobby(w, title):
    # Raise doors, lettering and glass awnings together above the radial stairs.
    before = {key: len(geo[0]) for key, geo in data.items() if key[0] == item}
    lobby(w, title)
    for key, (vertices, _, _) in data.items():
        if key[0] == item:
            start = before.get(key, 0)
            vertices[start:] = [(x, z, y + 2.52) for x, z, y in vertices[start:]]
    facades[-1][3] += 2.52


def lantern():
    """Outward-sloping glazing under the elliptical brow on the east end."""
    global offset, detail
    offset = (0, 0, 0)
    outline = next(site["outline"] for site in survey["sites"] if site["kit"] == "Library")

    def point(p, h, lip=0):
        x, z = p
        k = (h * 0.107 + lip) / max(1, hypot(x - 65, z + 25))
        return x + (x - 65) * k, h, z + (z + 25) * k

    for p, q in zip(outline, outline[1:] + outline[:1]):
        x, z = [(a + b) * 0.5 for a, b in zip(p, q)]
        if not (46 < x < 81 and z > -32 and cos(atan2(q[1] - p[1], p[0] - q[0])) > -0.25):
            continue

        def pane(u, v, bottom, top, lip, col, kind="wall"):
            def at(t, h):
                return point([a + (b - a) * t for a, b in zip(p, q)], h, lip)

            face([at(v, bottom), at(u, bottom), at(u, top), at(v, top)], col, kind, (0.73, 0.77, 1, 0.96))

        n = max(1, round(hypot(p[0] - q[0], p[1] - q[1]) / 1.9))
        for i in range(n):
            # Pale green lower band and darker upper windows divided by the
            # projecting transom that wraps the entire tilted east end.
            pane(i / n, (i + 1) / n, -0.12, 11.98, 0.04, [0x416E62, 0x507D70, 0x477764][i % 3], "glass")
            pane(i / n, (i + 1) / n, 11.98, 16.4, 0.04, [0x2B534B, 0x30534D, 0x314F49][i % 3], "glass")
            pane(i / n, (i + 1) / n, 16.4, 21.02, -0.14, 0x325668, "glass")
            pane(i / n, (i + 0.051) / n, 0, 16.42, 0.123, 0x859E96)
            pane(i / n, (i + 0.145) / n, 16.4, 20.98, 0.14, trim)
            detail = 1
            pane((i + 0.47) / n, (i + 0.49) / n, 0.42, 16.36, 0.108, 0x879B90)
            detail = 0
        pane(0, 1, 11.73, 12.26, 0.268, 0x405449)
        pane(0, 1, 12.26, 12.39, 0.299, 0x97A58F)
        pane(0, 1, 16.16, 16.49, 0.318, 0x9AA799)
        for h in [0.32, 4.02, 7.98, 15.98]:
            pane(0, 1, h, h + 0.095, 0.112, alum)
        pane(0, 1, 20.75, 21.54, 1.29, trim)
        for h, reverse in [(20.76, False), (21.53, True)]:
            row = [point(p, h, 1.29), point(q, h, 1.29), point(q, h, -6.8), point(p, h, -6.8)]
            face(row if reverse else row[::-1], 0xB6B3A8)
    post(65, -24, 19.39, 21.45, 13.49, 0xCDD0CE, 40)
    # Raised circular roof lantern, with a radial frame and concentric glass rings.
    post(65, -24, 21.44, 22.5, 6.48, 0xF2EEE5, 48, 6.12)
    for i in range(4):
        r = 6.08 - i * 1.49
        post(65, -24, 22.5 + i * 0.32, 22.79 + i * 0.32, r, 0x537886, 48, r - 1.44)
        post(65, -24, 22.51 + i * 0.32, 22.58 + i * 0.32, r + 0.03, trim, 48)


def plaza_flag():
    """Flag and brushed-metal mast on the lakeside of the central court."""
    global offset
    # Aerial view: the mast is inside the small dark roundel, not against the lake road.
    offset = (0, 4.5, 0)
    solid(0, 4.5, 4.9, 3.2)
    post(0, 0, 0.065, 0.136, 3.61, 0xA99380, 40)
    post(0, 0, 0.137, 0.168, 3.26, 0xD5C2AB, 40)
    for i in range(3):
        box(0, 0.16 + 0.136 * i, 0, 4.91 - 0.46 * i, 0.154, 3.19 - 0.4 * i, 0xA99A85 if i == 0 else 0xD7CFC0)
    post(0, 0, 0.5, 1.36, 0.274, rail, 12, 0.189)
    post(0, 0, 1.31, 22.91, 0.139, alum, 12, 0.077)
    post(0, 0, 22.91, 23.12, 0.109, 0xE2CD98, 10, 0.066)

    def cloth(u, v, d=0):
        return (
            u + 0.088,
            22.72 - v - 0.081 * u + 0.092 * sin(2.4 * u - 0.4 * v),
            d + 0.192 * sin(1.61 * u + 0.28 * v) * min(1, u),
        )

    for j in range(8):
        for i in range(24):
            u, v = i * 0.1875, j * 0.375
            points = [cloth(u, v), cloth(u + 0.1875, v), cloth(u + 0.1875, v + 0.375), cloth(u, v + 0.375)]
            face(points[::-1], 0xE52120)
            face(points, 0xDA211D)
    for x, y, rad in [(5, 5, 3), (10, 2, 1), (12, 4, 1), (12, 7, 1), (10, 9, 1)]:
        angle = atan2(5 - y, 5 - x) if x > 5 else -pi / 2
        for direction in (-1, 1):
            ring = []
            for i in range(10):
                a = angle + i * pi / 5
                r = rad * (0.382 if i % 2 else 1)
                ring.append(cloth(0.15 * (x + r * cos(a)), 0.15 * (y + r * sin(a)), 0.044 * direction))
            face(ring[::-direction], 0xFFE447)
    offset = (0, 0, 0)


def landmarks():
    global offset
    begin("Library")
    library_canopy()
    plaza_flag()
    for x, z, a, w, title in [(32.31, -42.375, -0.578, 11.2, "图书馆"), (5.62, -51.69, -0.03, 6.3, "图书馆")]:
        offset = (x, z, a)
        raised_lobby(w, title)
    lantern()
    for x, z, a in [(38, -97, -0.3), (76, -82, -0.72), (103, -45, -1.23)]:
        offset = (x, z, a)
        box(0, 19.7, 0, 25, 0.55, 24, 0x777772)
        box(0, 20.22, -5, 22, 0.67, 3, 0x7192A1, "glass")
    for i in range(24):
        a = i * tau / 24
        offset = (65, -24, a)
        for j in range(4):
            box(0, 22.71 + 0.32 * j, 5.38 - j * 1.49, 0.094, 0.15, 1.5, trim)
    begin("Museum")
    offset = (-48.395, -20.28, 1.116)
    raised_lobby(9.66, "校史馆")
    offset = (-37.91, -35.455, 0.763)
    raised_lobby(5.82, "校史馆")
    for i in range(17):
        a = 0.463 + 0.047 * i
        offset = (-sin(a) * 55, -cos(a) * 55, a)
        box(0, 15.66, 0, 2.94, 0.34, 0.62, trim)
        box(0, 15.76, -2, 0.16, 0.45, 4.5, trim)
    begin("Office")
    offset = (-83, -36, 0.51)
    for i in range(-4, 5):
        box(i * 1.12, 43.24, -1.4, 0.34, 1.64, 14, trim)
    box(0, 44.06, -1.4, 11, 0.2, 14, trim)
    offset = (-77.54, -32.47, 1.114)
    lobby(12.5, "行政楼")
    # Freestanding roof lettering and open steel supports.
    offset = (-87.42, -31.54, 0.87)
    for i in range(-8, 9):
        box(i * 1.86, 45.32, 8.21, 0.082, 5.5, 0.13, rail)
    for y in [43.62, 47.94]:
        box(0, y, 8.24, 30.06, 0.085, 0.09, rail)
    world_sign("厦门理工学院", -3.64, 46.02, 8.49, 21.86, 4.10, "red")
    world_sign("XMUT", 11.2, 45.61, 8.5, 6.89, 2.19, "initials")
    office_balconies(next(site["outline"] for site in survey["sites"] if site["kit"] == "Office"))
    offset = (-67.94, -53.5, 1.03)
    box(0, 44.34, -4.42, 3.15, 3.41, 10.26, stone)
    begin("Atrium")
    # Tapered glass entrance and the ridge of the diagonal spine.
    for i in range(28):
        a = tau * i / 28
        offset = (130, 117, 0)

        def r(t, y):
            return (sin(t) * (7.03 - 0.126 * y), y, cos(t) * (7.03 - 0.126 * y))

        face([r(a, 0), r(a + tau / 28, 0), r(a + tau / 28, 22.8), r(a, 22.8)], 0x529F9D, "glass")
        face([r(a, 0), r(a + 0.024, 0), r(a + 0.024, 22.8), r(a, 22.8)], alum)
    for j in range(7):
        post(0, 0, 3.8 * j, 3.8 * j + 0.31, 7.16 - 0.47 * j, trim, 32)
    # Long white columned link at the approach to Mingli.
    offset = (120, 136, 0.76)
    for i in [-2, -1, 0, 1, 2]:
        x = i * 4.2
        post(x, 0, 0, 23.8, 0.4, trim)
        u, v = rotate(x, 0, 0.76)
        solid(120 + u, 136 + v, 0.8, 0.8)
        box(x, 23.62, -2.5, 0.42, 0.47, 8, trim)
    for j in range(1, 7):
        box(0, j * 3.82, -1.97, 17.3, 0.43, 4.11, trim)
        box(0, j * 3.82 + 1.2, 0.02, 16.8, 0.1, 0.11, rail)
        for i in range(-8, 9):
            box(i, j * 3.82 + 0.64, 0.02, 0.05, 1.23, 0.07, rail)
    solid(130, 117, 12.64, 12.64)
    offset = (189, 176, -0.792)
    for j in range(-7, 8):
        box(0, 23.6, j * 9, 11, 0.4, 8.57, 0x658496, "glass")
        box(0, 23.97, j * 9, 11.4, 0.38, 0.41, alum)
    begin("Rotunda")
    # Hollow annulus: exterior glazing covers the upper floors only.
    for i in range(48):
        a = i * tau / 48
        offset = (-159 + 21.74 * sin(a), 197.2 + 21.74 * cos(a), a)
        for j in range(8):
            y = j * 3.74
            box(0, y, 0, 3.44, 0.36, 7.26, 0xB9BBBD if j < 7 else base)
            if j < 7:
                if j >= 3:
                    face(
                        [
                            (1.24, y + 0.15, -3.36),
                            (-1.24, y + 0.15, -3.36),
                            (-1.24, y + 3.71, -3.36),
                            (1.24, y + 3.71, -3.36),
                        ],
                        0x374E5E,
                        "glass",
                    )

                elif j > 0:
                    for z in [-3.37, 3.36]:
                        patch(0, y + 1.13, z, 3.31, 0.093, rail)
                        patch(0, y + 0.31, z, 3.31, 0.29, alum)
        if i % 2 == 0:
            for d in [-3.57, 3.62]:
                post(0, d, 0, 29.3, 0.38, trim, 10)
                solid(-159 + (21.74 + d) * sin(a), 197.2 + (21.74 + d) * cos(a), 0.76, 0.76)
            box(0, 28.99, 0, 0.36, 0.58, 9.41, stone)
        # The high projecting circular canopy sits clear of the upper glazing.
        # Build a real annulus, using adjacent chords rather than overlapping boxes.
        offset = (-159, 197.2, 0)
        left, right = a - tau / 96, a + tau / 96

        def p(t, r, y):
            return sin(t) * r, y, cos(t) * r

        for y, col in [(29.39, 0xBBB9B0), (29.04, 0xD7D0BC)]:
            ring = [p(left, 16.14, y), p(right, 16.14, y), p(right, 29.65, y), p(left, 29.65, y)]
            face(ring if y > 29.1 else ring[::-1], col)
        for r in [16.14, 29.65]:
            side = [p(left, r, 29.04), p(right, r, 29.04), p(right, r, 29.39), p(left, r, 29.39)]
            face(side if r > 20 else side[::-1], trim)
        offset = (-159 + 21.74 * sin(a), 197.2 + 21.74 * cos(a), a)
        for j in range(3, 7):
            y = j * 3.74
            patch(0, y + 1.8, 3.66, 3.36, 3.76, 0x35536A, "glass", (0.85, 0.83, 0.95, 0.93))
            patch(0, y + 1.82, 3.697, 0.063, 3.76, 0x3A4C55)
            for v in (0, 1.81):
                patch(0, y + v, 3.7, 3.37, 0.084, 0x44545D)
        for y in (11.23, 26.22):
            patch(0, y, 3.72, 3.4, 0.28, stone)

        for j in (1, 2):
            y = j * 3.74
            for v in (0.48, 0.81):
                patch(0, y + v, 3.72, 3.39, 0.072, alum)
            for k in range(-3, 4):
                patch(k * 0.47, y + 0.73, 3.69, 0.038, 0.83, rail)

    # Place the doors directly on the front chord of each surveyed footprint.
    for key, edge, opening in [("Arts", 3, 12.6), ("Gym", 6, 6.24), ("Arena", 10, 16.32)]:
        begin(key)
        outline = next(row["outline"] for row in survey["sites"] if row["kit"] == key)
        (u, v), (U, V) = outline[edge : edge + 2]
        x, z, a = (u + U) / 2, (v + V) / 2, atan2(V - v, u - U)
        offset = (x, z, a)
        w = hypot(U - u, V - v)
        if key in ("Gym", "Arena"):
            sports_roof(key, w)
        if key == "Gym":
            # Deep structural eave above a recess, narrow red vertical lettering.
            box(0, 17.31, -22.9, w + 1.42, 0.52, 50.22, stone)
            for j in range(-6, 7):
                box(j * w / 13, 17.17, 4.61, 0.229, 0.42, 6.4, trim)
            box(0, 17.22, 7.76, w + 0.87, 0.61, 0.43, trim)
            for i, ch in enumerate("体育部"):
                world_sign(ch, w * 0.395, 11.92 - i * 1.95, 1.01, 1.41, 1.53, "red")
            for j in range(6):
                patch(w * 0.34 + j * 1.28, 2.57, 0.25, 1.05, 1.17, dark, "glass")
            box(0, 4.84, 2, opening * 2.22, 0.24, 4.13, 0x484746)
            for side in [-1, 1]:
                box(side * (opening / 2 + 0.24), 2.2, 0.85, 0.48, 4.4, 0.67, stone)
            box(0, 4.32, 0.85, opening + 1, 0.4, 0.71, stone)
        elif key == "Arts":
            # White slab, an inset band of glass above a projecting portico.
            box(0, 17.22, -24, w + 1, 0.52, 49.3, stone)
            box(0, 5.86, 2.82, w * 0.9, 0.49, 6.83, 0xC3CAC7)
            for j in range(-6, 7):
                box(j * 3.33, 5.51, 2.85, 0.18, 0.34, 6.2, 0x818989)
            world_sign("艺术会堂", 0, 14.03, 0.3, 12.27, 2.27)
            for j in range(6):
                box(
                    0,
                    0.091 + j * 0.079,
                    2.76 - j * 0.25,
                    29.75 - j * 0.32,
                    0.18 + j * 0.158,
                    4.52 - j * 0.48,
                    0xB8B7AE,
                )
        else:
            # Splayed concrete aprons and planted shoulders below the folded fins.
            box(0, 4.67, 1.58, opening * 1.12, 0.39, 4.03, 0xBDAC96)
            eave(0, 4.86, opening * 1.14, 0.12, 3.26, 3.74, stone, base)
            patch(0, 4.2, 0.27, opening, 0.48, 0x38474B)
            for k in range(-5, 6):
                box(k * opening * 0.096, 4.39, 1.95, 0.092, 0.18, 3.21, rail)
            for side in [-1, 1]:
                centre = side * (w * 0.44 - 8.5)

                # Opposite longitudinal grades, with continuous coping and
                # a triangular grass bank falling away towards the plaza.
                def slope(t, lift, depth):
                    return (centre + (t - 0.5) * 17, 0.13 + 3.27 * (0.5 + side * (0.5 - t)) + lift, depth)

                def span(lo, hi, col):
                    face([slope(0, *lo), slope(1, *lo), slope(1, *hi), slope(0, *hi)], col)

                span((0, 2.56), (0, 0.18), 0xD0C4B4)
                span((0, 0.18), (-0.16, 0.18), 0xA69E8E)
                span((0.22, 2.68), (0.22, 2.49), 0xE9E2D8)
                span((-0.08, 2.68), (0.22, 2.68), 0xD7CEBD)
                span((0.93, 2.61), (1.01, 2.61), rail)
                span((0.51, 2.59), (0.545, 2.59), alum)
                for i in range(15):
                    dx, h, d = slope(i / 14, 0, 2.58)
                    box(dx, h + 0.58, d, 0.071, 0.81, 0.073, rail)
                toe = [(slope(t, 0, 0)[0], 0.075, 7.8) for t in (0, 1)]
                # Split the ruled surface into narrow turf strips to avoid a
                # diagonal crease between the high and low ends.
                for i in range(16):
                    a0, a1 = i / 16, (i + 1) / 16
                    edge = [(slope(t, 0, 0)[0], 0.075, 7.8) for t in (a0, a1)]
                    face([*edge, slope(a1, 0, 2.65), slope(a0, 0, 2.65)], 0x84A456, ao=(0.74, 0.74, 1, 1))
                for t in [0, 1]:
                    dx, _, _ = slope(t, 0, 0)
                    face(
                        [(dx, 0, 0.18), slope(t, 0, 0.18), slope(t, 0, 2.65), toe[t], (dx, 0, 7.8)][
                            :: 1 if t else -1
                        ],
                        0xBEAF96,
                    )
                u, v = rotate(centre, 4, a)
                solid(x + u, z + v, 17.12, 7.63, a)
        count = round(opening / 1.52)
        for i in range(count):
            dx = opening * ((i + 0.5) / count - 0.5)
            patch(dx, 2.05, 0.85, opening / count - 0.021, 3.98, 0x254151, "glass")
            patch(dx + opening / count / 2, 2.05, 0.91, 0.088, 4, alum)
            patch(dx + opening / count * 0.37, 1.43, 0.98, 0.066, 0.93, trim)
        patch(0, 3.07, 1, opening, 0.09, alum)
        dx, dz = rotate(0, 0.49, a)
        solid(x + dx, z + dz, opening + 0.58, 1.02, a)
    begin("Residence")
    offset = (343.61, -306.65, -0.134)
    for s in (-1, 1):
        for j in range(10):
            box(0, j * 6.56 + 0.14, s * 16.12, 44.5, 0.59, 0.48, trim)
        for i in range(-5, 6):
            box(i * 4.21, 30.9, s * 16.1, 0.47, 62.5, 0.78, trim)
            for d in [-0.27, 0.27]:
                box(i * 4.21 + d, 29.52, s * 15.68, 0.19, 59, 0.39, 0x414955)
        box(s * 21.99, 31.34, 0, 0.44, 62.68, 31.93, stone)
        box(0, 62.59, s * 16.09, 44.5, 0.47, 0.45, trim)
    begin("Stand")
    offset = (218.9, -159.7, -0.82)
    solid(218.9, -159.7, 137, 9.2, -0.82)
    for j in range(11):
        box(0, 0.20 * j, -4.5 + j * 0.83, 137, 0.40 * j + 0.35, 0.88, grey)
        box(0, 0.4 * j + 0.23, -4.55 + j * 0.83, 134, 0.12, 0.61, 0x377984 if j % 2 else 0x517B86)
        box(0, 0.4 * j + 0.252, -4.55 + j * 0.83, 17.2, 0.13, 0.63, 0xBC4942)
    for j in (-2.5, -1.5, -0.5, 0.5, 1.5, 2.5):
        box(j * 8, 4.4, 3, 0.42, 8.8, 0.48, trim)
        box(j * 8, 8.7, -1, 0.4, 0.45, 12, trim)
    box(0, 9.05, -0.7, 44, 0.33, 12.3, trim)


def phase_six(plan):
    """Sports district hall of residence. The storey count is documented.
    Slab heights, corner radii, entrance and two-storey bays are fitted.
    fireHeight is a design datum, not the surveyed roof elevation.
    """
    global offset, detail
    begin("PhaseSix")
    width, depth = plan["w"], plan["d"]
    solid(0, 0, width, depth)
    lobby = 4.6
    n = plan["floors"] - 1
    slab = (plan["fireHeight"] - lobby) / n
    cornice = lobby + n * slab
    # Shadowed plinth with a glazed common room and a recessed entrance.
    box(0, lobby / 2, 0, width - 5.4, lobby, depth - 5.5, 0x8A8780)
    box(0, lobby + (cornice - lobby) / 2, 0, width - 4.6, cornice - lobby, depth - 4.6, 0xC8C5B8)
    for i in range(4):
        offset = (0, 0, i * pi / 2)
        row, edge = (width, depth / 2) if i % 2 == 0 else (depth, width / 2)
        bays = 10 if not i % 2 else 6
        inset = edge - 2.3
        bay = (row - 5.0) / bays
        patch(0, 2.3, edge - 2.72, row - 6, 3.94, 0x293E48, "glass")
        for k in range(bays + 1):
            x = (k - bays / 2) * bay
            box(x, 2.3, edge - 1.2, 0.51, 4.6, 0.56, 0xC5C0AD)
            box(x, (cornice + lobby) / 2, edge - 0.32, 0.38, cornice - lobby, 0.63, trim)
            # Vertical fins and window reveals only in the approaching LOD.
            detail = 1
            box(x, (cornice + lobby) / 2, inset + 0.75, 0.19, cornice - lobby, 1.49, 0x64594F)
            if k < bays:
                patch(x + bay / 2, (cornice + lobby) / 2, inset + 0.09, 0.10, cornice - lobby, 0xABC0BE)
            detail = 0
        for j in range(n):
            y = lobby + j * slab
            band = j % 2 == 0
            patch(
                0,
                y + slab * 0.5,
                inset + 0.04,
                row - 5.1,
                slab - 0.15,
                [0x344749, 0x4B626A, 0x40535A][(i + j * 7) % 3],
                "glass",
            )
            box(0, y, edge - 1.12, row - 4.62, 0.22, 2.29, 0xBBBAAE)
            patch(0, y + 0.7, edge - 0.53, row - 5, 1.06, 0x5A625F if band else 0x666E6F)
            if band:
                box(0, y + 0.03, edge - 0.17, row - 4.7, 0.52, 0.39, trim)
            detail = 1
            patch(0, y + 1.23, edge - 0.48, row - 5, 0.085, 0xCED4D2)
            # Vary the state of sliding screens while retaining a regular grid.
            for k in range(bays):
                if (i * 11 + j * 7 + k * 5) % 7 < 3:
                    patch(
                        (k + 0.25 - bays / 2) * bay,
                        y + 1.87,
                        inset + 0.075,
                        bay * 0.46,
                        2.72,
                        [0xA8A799, 0x817F74, 0x7B8C93][(i + k + j) % 3],
                    )
            detail = 0
        # Paired return walls frame banks of balconies and a corner stairwell.
        for s in [-1, 1]:
            box(s * (row * 0.5 - 1.64), cornice / 2, edge - 1.3, 1.51, cornice, 2.35, stone)
        box(0, cornice, edge - 0.61, row - 1.6, 1.18, 1.25, trim)
    offset = (0, 0, 0)
    # Dark end cores with slit glazing and separate rooftop lift overruns.
    for s in [-1, 1]:
        x = s * (width / 2 - 0.53)
        box(x, cornice / 2, 0, 0.96, cornice, 5.04, 0x8E7F70)
        for j in range(plan["floors"]):
            y = (lobby + (j - 0.5) * slab) if j else 2.25
            box(x + s * 0.49, y, 0, 0.06, 2.2, 2.08, dark, "glass")
        box(s * 12, cornice + 1.58, -2, 7.08, 3.17, 8.6, 0xBCB8AB)
        box(s * 12, cornice + 3.19, -2, 7.58, 0.27, 9.04, trim)
    box(0, cornice - 0.15, 0, width - 1.18, 0.28, depth - 1.19, 0x918F82)
    for k in [-1, 0, 1]:
        box(0, cornice + 0.33, k * 5.72, 14.2, 0.61, 4.2, 0x58666B)
    box(0, 3.8, depth / 2 - 0.14, 12, 0.34, 3.84, 0x6F675F)
    box(0, 3.8, depth / 2 + 1.74, 12.04, 0.42, 0.14, trim)
    for s in [-1, 1]:
        box(s * 5.52, 1.84, depth / 2 - 0.32, 0.34, 3.68, 0.35, grey)
    sign("学生公寓", 0, 4.77, depth / 2 + 0.24, 4.6, 1.1, 0, "ink")


def extras():
    global offset, detail
    begin("Apartments")
    # Upper storeys framed in pairs, recessed balcony screens on the court side.
    box(0, 30.7, 0, 25, 61.4, 23, 0xBEBDB6)
    solid(0, 0, 27.4, 25.4)
    for i in range(4):
        offset = (0, 0, i * pi / 2)
        z = 11.5 if not i % 2 else 12.5
        n = 6 if not i % 2 else 5
        for j in range(19):
            patch(0, j * 3.2 + 1.56, z + 0.07, n * 3.97, 2.76, 0x364556, "glass")
            box(0, j * 3.2 + 0.14, z + 0.6, n * 4, 0.24, 1.34, grey)
            box(0, j * 3.2 + 0.92, z + 1.17, n * 4, 0.72, 0.12, rail)
        for j in range(11):
            box(0, 6.38 * j + 0.08, z + 1.44, n * 4 + 0.58, 0.42, 0.43, trim)
        for j in range(n + 1):
            u = (j - n / 2) * 4
            box(u, 32, z + 1.22, 0.46, 64, 0.97, trim)
            detail = 1
            for s in (-1, 1):
                for t in [1, 2, 3]:
                    box(u + s * t * 0.18, 30.5, z + 0.91, 0.08, 61, 0.25, 0x3C4548)
            detail = 0
    # Curved strip windows on the outside corner of the new dormitory.
    offset = (0, 0, 0)
    for i in range(10):
        a = pi * i / 20

        def curve(t, y, r=3.75):
            return (10.21 + r * sin(t), y, 9.21 + r * cos(t))

        for j in range(19):
            y = 3.2 * j
            for lo, hi, col, kind, r in [
                (0, 0.42, stone, "wall", 3.85),
                (0.42, 3.21, 0x40586C, "glass", 3.77),
            ]:
                face(
                    [
                        curve(a, y + lo, r),
                        curve(a + pi / 20, y + lo, r),
                        curve(a + pi / 20, y + hi, r),
                        curve(a, y + hi, r),
                    ],
                    col,
                    kind,
                )
        if i % 2 == 0:
            face(
                [
                    curve(a, 0, 3.79),
                    curve(a + 0.025, 0, 3.79),
                    curve(a + 0.025, 61, 3.79),
                    curve(a, 61, 3.79),
                ],
                alum,
            )
    begin("Shuttle")
    box(0, 1.61, 0, 7, 3.22, 4, stone)
    solid(0, 0, 7, 4)
    for s in [-1, 1]:
        box(0, 1.85, 2.08 * s, 5.6, 1.41, 0.19, glass, "glass")
        for i in range(-2, 3):
            box(i, 1.85, 2.21 * s, 0.1, 1.47, 0.1, alum)
        box(3.52 * s, 1.72, 0, 0.13, 1.49, 3, glass, "glass")
    for i in range(9):
        box(0, 3.29 + i * 0.108, 0, 8 - 0.31 * i, 0.16, 5 - 0.49 * i, 0x55616B)
    begin("Bike")
    for s in [-1, 1]:
        for i in range(12):
            a = i * pi / 6
            x = s * 0.56 + 0.33 * cos(a)
            y = 0.35 + 0.33 * sin(a)
            face(
                [
                    (x, y, 0.025),
                    (s * 0.56 + 0.33 * cos(a + pi / 6), 0.35 + 0.33 * sin(a + pi / 6), 0.025),
                    (s * 0.56 + 0.277 * cos(a + pi / 6), 0.35 + 0.277 * sin(a + pi / 6), 0.025),
                    (s * 0.56 + 0.277 * cos(a), 0.35 + 0.277 * sin(a), 0.025),
                ],
                0x30373A,
                "frond",
            )
        for i in range(7):
            box(s * (0.56 - i * 0.079), 0.35 + i * 0.057, 0, 0.106, 0.079, 0.06, 0x347D89)
    box(-0.26, 0.66, 0, 0.05, 0.61, 0.06, rail)
    box(-0.26, 0.978, 0, 0.29, 0.07, 0.17, dark)
    box(0.48, 0.73, 0, 0.06, 0.78, 0.06, rail)
    box(0.48, 1.11, 0, 0.09, 0.058, 0.53, rail)
    box(0, 0.73, 0, 1.01, 0.055, 0.05, 0x348795)
    begin("Streetlight")
    post(0, 0, 0, 8.22, 0.116, alum, 8, 0.067)
    post(0, 0, 0, 0.64, 0.18, base, 8)
    for i in range(6):
        box(0, 8.16 + 0.46 * sin(i * 0.32), i * 0.23, 0.121, 0.145, 0.31, trim)
    box(0, 8.62, 1.61, 0.38, 0.14, 0.84, alum)
    for s, col in [(-1, 0x245881), (1, 0xA73F3F)]:
        box(0.07, 5.74, 0.45 * s, 0.075, 1.97, 0.62, col)
        for y in (4.75, 6.72):
            box(0.07, y, 0.4 * s, 0.09, 0.05, 0.91, alum)
    begin("Bench")
    for side in (-1, 1):
        x = side * 0.78
        box(x, 0.25, 0, 0.085, 0.49, 0.55, rail)
        box(x, 0.69, -0.225, 0.067, 0.57, 0.068, rail)
        box(x, 0.66, 0.035, 0.064, 0.061, 0.52, rail)
        box(x, 0.54, 0.267, 0.057, 0.27, 0.045, rail)
    for i in range(5):
        box(0, 0.491, -0.19 + 0.104 * i, 1.89, 0.073, 0.092, 0x92583B if i % 2 else 0xAB7146)
    for i in range(3):
        box(0, 0.638 + i * 0.124, -0.195, 1.87, 0.106, 0.075, 0xA46842)
    begin("Bin")
    box(0, 0.502, 0, 0.52, 0.92, 0.46, 0x385757)
    for i in range(-3, 4):
        box(i * 0.068, 0.405, 0.239, 0.052, 0.72, 0.026, 0x975E3B)
    box(0, 0.903, 0.245, 0.4, 0.18, 0.025, 0x172421)
    box(0, 1.06, 0, 0.59, 0.079, 0.52, 0x2B444A)
    begin("Stop")
    box(0, 1.63, 0, 6.4, 3.26, 3.2, stone)
    solid(0, 0, 6.5, 3.3)
    box(0, 1.78, 1.64, 5.12, 1.45, 0.17, glass, "glass")
    box(0, 3.44, 0, 7.4, 0.63, 4.4, 0x843932)
    sign("厦门理工学院", 0, 3.45, 2.22, 4.68, 0.5, 0, "light")


for s in survey["sites"]:
    if s["kit"] not in ("Rotunda", "Stand"):
        polygon_building(s)
tower()
landmarks()
extras()
feature_dir = OUT.parents[1].parent / "src/features/xmut"
sixth = json.loads((feature_dir / "phaseSix.json").read_text(encoding="utf-8"))
phase_six(sixth)
# Two mapped roads cross building outlines at ground level. Subtract a prism
# from the generated facade faces, keeping the upper floors and per-vertex AO.
# Width and headroom are estimates. Collision uses the same local frames.
passages = [
    ("NorthClass", -135.867, -248.327, 2.35694, 3.9, 15.2, 3.56),
    ("Atrium", 227.057, 214.617, 2.35216, 7.2, 24.8, 4.58),
]


def split_face(poly, dist):
    inside, outside = [], []
    a = poly[-1]
    da = dist(a)
    for b in poly:
        db = dist(b)
        if da * db < 0:
            u = da / (da - db)
            p = tuple(x + (y - x) * u for x, y in zip(a, b))
            inside.append(p)
            outside.append(p)
        if db <= 0:
            inside.append(b)
        if db >= 0:
            outside.append(b)
        a, da = b, db
    return inside, outside


def underpass(key, x, z, a, w, d, h):
    global offset

    def lateral(p):
        return (p[0] - x) * cos(a) + (p[1] + z) * sin(a)

    def along(p):
        return (p[0] - x) * sin(a) - (p[1] + z) * cos(a)

    planes = [
        lambda p: p[2] - h,
        lambda p: lateral(p) - w / 2,
        lambda p: -lateral(p) - w / 2,
        lambda p: along(p) - d / 2,
        lambda p: -along(p) - d / 2,
    ]
    for (name, _, _), geo in data.items():
        if name != key:
            continue
        vs, fs, cs = geo
        v, f, c = [], [], []

        def save(poly):
            if len(poly) < 3:
                return
            f.append(tuple(range(len(v), len(v) + len(poly))))
            for p in poly:
                v.append(p[:3])
                c.append(p[3:])

        for indices in fs:
            poly = [vs[i] + cs[i] for i in indices]
            if any(all(dist(p) >= 0 for p in poly) for dist in planes):
                save(poly)
                continue
            for dist in planes:
                poly, piece = split_face(poly, dist)
                save(piece)
                if not poly:
                    break
        geo[:] = [v, f, c]
    begin(key)
    offset = (x, z, a)
    box(0, h + 0.09, 0, w + 0.38, 0.18, d, 0xACAFAE)
    for s in (-1, 1):
        box(s * (w / 2 + 0.09), h / 2, 0, 0.2, h, d, 0xAFAFA9)
        box(s * w / 2, 0.41, 0, 0.08, 0.82, d, base)
        for k in range(-2, 3):
            box(s * w / 2, h * 0.5, k * d * 0.23, 0.18, h, 0.33, trim)
    for j in range(-2, 3):
        box(0, h - 0.06, j * d * 0.2, w * 0.51, 0.11, 0.31, trim)
    offset = (0, 0, 0)


for opening in passages:
    underpass(*opening)

# One local origin per cluster keeps GPU precision high, preserving individually surveyed corners.
polygon_building(
    dict(kit="Third", outline=[(-31, -8), (31, -8), (31, 8), (-31, 8)], holes=[], floors=9, name="")
)
# The third-phase blocks have three interrupted red ridges and dark stair towers.
begin("Third")
for section in (-21, 0, 21):
    for side in (-1, 1):
        offset = (section, 0, 0 if side == 1 else pi)
        for u in range(-4, 5):
            dx = u * 2.22
            face(
                [
                    (dx - 1.14, 29.85, 9.31),
                    (dx + 1.14, 29.85, 9.31),
                    (dx + 1.14, 32.93, 0),
                    (dx - 1.14, 32.93, 0),
                ],
                0x934334 if u % 2 else 0xAB4F39,
            )
            if abs(u) < 4:
                face(
                    [
                        (dx - 1.05, 31.47, 4.72),
                        (dx + 1.05, 31.47, 4.72),
                        (dx + 1.05, 32.61, 1.26),
                        (dx - 1.05, 32.61, 1.26),
                    ],
                    0x294863,
                    "glass",
                )
        box(0, 29.76, 9.21, 20.08, 0.24, 0.36, trim)
        for u in (-10, 10):
            face([(u, 29.36, 0), (u, 29.36, 9.23), (u, 32.91, 0)][:: 1 if u < 0 else -1], stone)
for x in (-10.5, 10.5):
    offset = (x, 0, 0)
    box(0, 15.87, 0, 3.06, 31.74, 18.81, 0x765F52)
    for side in (0, pi):
        offset = (x, 0, side)
        patch(0, 16.34, 9.43, 1.25, 28.16, 0xDBCBB2)
        patch(0, 16.34, 9.47, 1.02, 27.81, 0x334856, "glass")
        for j in range(9):
            patch(0, 3.28 * (j + 1), 9.51, 1.2, 0.127, trim)
    solid(x, 0, 3.06, 18.82)
offset = (0, 0, 0)
solid(0, 0, 63, 18)
for key in sorted({s["kit"] for s in survey["sites"]}):
    vertices = [p for s in survey["sites"] if s["kit"] == key for p in s["outline"]]
    x, z = [round((min(coords) + max(coords)) * 0.5, 2) for coords in zip(*vertices)]
    radii[key] = round(max(hypot(a - x, b - z) for a, b in vertices) + 4)
    origins[key] = (x, z)
    places.append((key, x, z, 0))
    for (kit, kind, lod), (v, _, __) in data.items():
        if kit == key:
            v[:] = [(u - x, t + z, y) for u, t, y in v]
    for m in masses[key]:
        m[0] -= x
        m[1] -= z
    for sign_data in facades:
        if sign_data[0] == key:
            sign_data[2] -= x
            sign_data[4] -= z


def banyan():
    # Buttress roots and pendent aerial roots ride under the shared broadleaf crown.
    begin("Banyan")
    for j in range(9):
        a = j * 2.4
        spread = rng.uniform(0.45, 0.96)
        for i in range(5):

            def ring_point(step, k):
                t = step / 5
                r = 0.116 * (1 - t) + 0.031 + 0.031 * sin(t * pi)
                x, z = rotate(
                    r * sin(k * tau / 6),
                    0.14 + spread * 0.81 * t + r * cos(k * tau / 6),
                    a + 0.16 * sin(t * pi),
                )
                return (x, (1 - t) ** 2 * 1.53 - 0.064, z)

            for k in range(6):
                face(
                    [ring_point(i, k), ring_point(i + 1, k), ring_point(i + 1, k + 1), ring_point(i, k + 1)],
                    0x806858,
                    "wall",
                    (1, 0.87, 0.87, 1),
                )
    for j in range(3):
        angle = j * 2.094 + 1.36

        def vine(t, k):
            phi = tau * k / 7
            r = 0.122 * (1 - 0.67 * t)
            dx, dz = rotate(r * sin(phi), 0.26 + 0.16 * sin(4.4 * t + j) + r * cos(phi), angle + 1.74 * t)
            return (dx, 4.1 * t + 0.02, dz)

        for step in range(8):
            t = step / 8
            for k in range(7):
                face(
                    [vine(t, k), vine(t, k + 1), vine(t + 0.125, k + 1), vine(t + 0.125, k)],
                    0x786655,
                    "wall",
                )
    # Slender fused roots shelter in the hollows between older buttresses.
    for j in range(6):
        angle = j * 1.047 + 0.53

        def root(t, k):
            phi = tau * k / 5
            r = 0.032 + 0.014 * cos(5.2 * t + j)
            drift = 0.066 * sin(t * 6 + j) + r * sin(phi)
            x, z = rotate(drift, 0.29 + 0.18 * (1 - t) ** 3 + r * cos(phi), angle + t * 0.78)
            return (x, (2.84 + 0.35 * sin(j)) * t - 0.035, z)

        for step in range(5):
            u, v = step / 5, (step + 1) / 5
            for k in range(5):
                face([root(u, k), root(u, k + 1), root(v, k + 1), root(v, k)], 0x846D5B)
    for j in range(7):
        a = j * 2.4
        spread = rng.uniform(2.1, 3.24)
        for i in range(5):

            def branch(step, k):
                t = step / 5
                r = 0.18 * (1 - t) + 0.039
                x, z = rotate(r * sin(k * tau / 7), spread * t, a + 0.19 * sin(t * pi))
                return (x, 2.66 + j * 0.17 + 2.62 * t**0.72 + r * cos(k * tau / 7), z)

            for k in range(7):
                face(
                    [branch(i, k), branch(i + 1, k), branch(i + 1, k + 1), branch(i, k + 1)],
                    0x625144,
                    "wall",
                )
        for i in range(4):
            t = rng.uniform(0.59, 1)
            x, z = rotate(0, spread * t, a + 0.19 * sin(t * pi))
            y = 2.66 + j * 0.17 + 2.62 * t**0.72
            drop = rng.uniform(0.42, 1.85)
            post(x, z, y - drop, y, 0.009, 0x675844, 4, 0.026)
            if i == 2:
                post(x + 0.044, z, y - 0.63 * drop, y, 0.008, 0x75664E, 4, 0.018)


banyan()

gate()
pavilion()
palm()
ornate()
places.extend(
    [
        ("Gate", 0.3, 426.12, -0.066),
        ("Motto", 0, 401, 0.02),
        ("Wayfinding", 14, 149, -0.14),
        ("Pavilion", -55.93, -168.96, 0.27),
        ("Shuttle", -68, -484, 0.21),
        ("PhaseSix", sixth["x"], sixth["z"], sixth["a"]),
        ("Apartments", 312, -259, 0.76),
        *json.loads((feature_dir / "residence.json").read_text(encoding="utf-8")),
        ("Stop", -109, -498, pi),
        ("Shuttle", -146, 376, -0.04),
    ]
)


def mat(kind):
    if kind not in materials:
        m = bpy.data.materials.new("MAT_" + kind)
        m.use_nodes = True
        nt = m.node_tree
        bsdf = nt.nodes.get("Principled BSDF")
        bsdf.inputs["Roughness"].default_value = {"glass": 0.18, "frond": 0.51}.get(kind, 0.79)
        if kind == "glass":
            bsdf.inputs["Metallic"].default_value = 0.32
        vertex = nt.nodes.new("ShaderNodeVertexColor")
        vertex.layer_name = "Tint"
        nt.links.new(vertex.outputs["Color"], nt.nodes.get("Principled BSDF").inputs["Base Color"])
        materials[kind] = m
    return materials[kind]


def mesh_for(key, kind, lod, geo):
    v, f, colors = geo
    name = f"SM_{key}_{kind}_LOD{lod}"
    m = bpy.data.meshes.new(name)
    m.from_pydata(v, [], f)
    if m.validate():
        raise ValueError("Invalid mesh " + name)
    layer = m.color_attributes.new("Tint", "FLOAT_COLOR", "POINT")
    layer.data.foreach_set("color", [x for rgb in colors for x in rgb])
    m.materials.append(mat(kind))
    obj = bpy.data.objects.new(name, m)
    scene.collection.objects.link(obj)
    count = sum(len(face) - 2 for face in f)
    counts[name] = count
    templates.setdefault(key, []).append(obj)
    return obj


for (key, kind, lod), geo in data.items():
    mesh_for(key, kind, lod, geo)
print("Kit triangles", sum(counts.values()), flush=True)
if sum(counts.values()) > 300000 or any(not n.startswith("SM_") or count < 1 for n, count in counts.items()):
    raise ValueError("Mesh budget or naming error")
if any(k not in templates for k, *_ in places):
    raise ValueError("Missing placement kit")

# The still-image studio uses raw albedo, without the web lighting pass.
# It reuses geometry in memory and must never replace assets in public/.
studio = globals().get("XMUT_STUDIO", False)
if not studio:
    # Use a sibling script without changing the Blender module search path.
    runpy.run_path(str(ROOT / "daylight.py"))["bake_daylight"](scene, templates, places)
    OUT.mkdir(exist_ok=True, parents=True)
    # Keep per-kit files so that the walking client can load details by proximity.
    with tempfile.TemporaryDirectory() as temp:
        for key, obs in templates.items():
            bpy.ops.object.select_all(action="DESELECT")
            for ob in obs:
                ob.select_set(True)
            path = Path(temp) / (key + ".glb")
            bpy.ops.export_scene.gltf(
                filepath=str(path),
                export_format="GLB",
                use_selection=True,
                export_vertex_color="ACTIVE",
                export_all_vertex_colors=False,
                export_materials="EXPORT",
                export_animations=False,
                export_yup=True,
                export_extras=False,
            )
            subprocess.run(
                [PACK, "-i", str(path), "-o", str(OUT / path.name), "-cc", "-kn", "-km", "-vp", "14"], check=True
            )


# Recompute clearance after each rebuild. Capture every transformed vertex
# from the source geometry before the objects are reparented for editing.
def obstacle_envelopes():
    bounds = []
    for key, x, z, angle in places:
        if key not in {
            "Third",
            "PhaseSix",
            "Residence",
            "Apartments",
            "Tower",
            "Arena",
            "Office",
            "Gym",
            "Library",
            "Museum",
            "Arts",
        }:
            continue
        points = [
            (*rotate(u, -v, angle), y)
            for (k, _, _), (verts, _, _) in data.items()
            if k == key
            for u, v, y in verts
        ]
        xx, zz, yy = zip(*points)
        bounds.append(
            [key, *[round(a, 2) for a in (x + min(xx), x + max(xx), z + min(zz), z + max(zz), max(yy))]]
        )
    return bounds


payload = {
    "roofBounds": obstacle_envelopes(),
    "passages": passages,
    "radii": radii,
    "places": places,
    "solids": {k: masses[k] for k in templates},
    "signs": facades,
    "triangles": counts,
}
plan = json.loads(
    subprocess.check_output(
        [os.getenv("NODE", "node"), str(ROOT / "preview.mjs")], input=json.dumps(payload).encode()
    )
)


def collection(name):
    group = bpy.data.collections.new(name)
    scene.collection.children.link(group)
    return group


buildings = collection("01 · 建筑与构筑物")
paths = collection("02 · 地形、道路与水面")
planting = collection("03 · 树位与灌木代理")
details = collection("04 · 路灯与自行车")
for key, x, z, a, scale, y in plan["plants"]:
    group = (
        planting
        if key in ("Banyan", "Palm")
        else details
        if key in ("Streetlight", "Lamp", "Bike", "Bench", "Bin")
        else buildings
    )
    for ob in templates[key]:
        if ob.name.endswith("_LOD2"):
            continue
        copy = ob.copy()
        copy.location = (x, -z, y if key not in radii else 0)
        copy.rotation_euler.z = a
        copy.scale = (scale * 1.11, scale * 1.11, scale * 0.91) if key == "Banyan" else (scale,) * 3
        group.objects.link(copy)
for obs in templates.values():
    for ob in obs:
        bpy.data.objects.remove(ob, do_unlink=True)


# The preview is created after export. Linked canopy proxies make selective
# editing practical without duplicating the web renderer's alpha cards.
def preview_mesh(key, group):
    geo = data.pop((key, "wall", 0))
    ob = mesh_for(key, "wall", 0, geo)
    counts.pop(ob.name)
    scene.collection.objects.unlink(ob)
    group.objects.link(ob)
    return ob


begin("Ground")
for w, d, _, _, z, x in plan["ground"]:
    face(
        [
            (x - w / 2, -0.025, z - d / 2),
            (x - w / 2, -0.025, z + d / 2),
            (x + w / 2, -0.025, z + d / 2),
            (x + w / 2, -0.025, z - d / 2),
        ],
        0x7D995D,
    )


def ribbon(rows, col):
    for (v, w), (p, q) in zip(rows, rows[1:]):
        verts = [v, w, q, p]
        a, b, c = map(Vector, verts[:3])
        if (b - a).cross(c - a).y < 0:
            verts.reverse()
        face(verts, col)


for rows in plan["terrain"]:
    ribbon(rows, 0x7D995D)
preview_mesh("Ground", paths)
begin("Ridges")
for rows, col in plan["ridges"]:
    ribbon(rows, col)
preview_mesh("Ridges", paths)
begin("RoseWall")
for x, y, z, w, h, d, a, c in plan["blocks"]:
    box(x, y, z, w, h, d, c, angle=a)
preview_mesh("RoseWall", planting)
begin("Roads")
for kind, rows in plan["ribbons"]:
    ribbon(rows, 0xDDD3B9 if kind in ("garden", "footway", "bridge") else 0x555657)
for poly in survey["paved"]:
    cap([poly], 0.036, 0xD0CFBC)
for x, z, w, d in [(0, 444, 93, 90), (-105, -621, 86, 100)]:
    box(x, 0.01, z, w, 0.07, d, 0xDAD5C8)
post(0, 0, 0, 0.06, 33, 0xDDD5C9, 72)
for x in [-119, -79]:
    box(x, 0.053, -621, 9.4, 0.06, 52, 0x789553)
preview_mesh("Roads", paths)
begin("Promenade")
for rows, col in plan["walks"]:
    ribbon(rows, col)
for x, y, z, w, h, d, a, c in plan["fittings"]:
    box(x, y, z, w, h, d, c, angle=a)
preview_mesh("Promenade", paths)
begin("Lake")
for shape in [survey["lake"], survey["pool"]]:
    cap([shape], 0.07, 0x387F82)
preview_mesh("Lake", paths)
begin("Sports")
for field in survey["fields"]:
    if field["kind"] == "track":
        ring = field["outline"]
        x, z = [(max(s) + min(s)) / 2 for s in zip(*ring)]
        cap([ring], 0.035, 0xA74B3A)
        cap([[(x + (u - x) * 0.84, z + (v - z) * 0.84) for u, v in ring]], 0.042, 0x486E36)
    else:
        cap([field["outline"]], 0.041, 0x47746C)
preview_mesh("Sports", paths)


def proxy(key, parts):
    begin(key)
    if key == "Cherry":
        post(0, 0, -0.02, 0.68, 0.032, 0x674B3F, 7, 0.018)
    if key == "Broadleaf":
        post(0, 0, -0.08, 6, 0.31, 0x564A3D, 7, 0.18)
    for x, y, z, r, h, col in parts:

        def point(i, j):
            a = tau * i / 8 + j * 0.22
            return (
                x + r * cos(a) * [0.29, 0.92, 1, 0.49][j],
                y + h * [-0.91, -0.4, 0.19, 0.88][j],
                z + r * sin(a) * [0.29, 0.92, 1, 0.49][j],
            )

        for j in range(3):
            for i in range(8):
                face(
                    [point(i, j), point(i, j + 1), point(i + 1, j + 1), point(i + 1, j)],
                    col,
                    ao=0.65 + 0.17 * j,
                )
        face([point(i, 3) for i in reversed(range(8))], col)
    return preview_mesh(key, planting)


canopy = proxy(
    "Broadleaf",
    [
        (0, 8, 0, 4.15, 3.4, 0x487239),
        (-2.4, 6.3, 0.74, 2.47, 2.61, 0x517A39),
        (1.87, 6.02, -1, 2.78, 2.21, 0x5F8543),
    ],
)
for t in plan["trees"]:
    ob = canopy.copy()
    s = t["scale"]
    r = s * (1.31 if t["banyan"] else 1)
    ob.location = t["x"], -t["z"], t["y"]
    ob.rotation_euler.z = t["a"]
    ob.scale = r, r, s * (0.91 if t["banyan"] else 0.91 + 0.22 * t["tint"])
    planting.objects.link(ob)
shrub = proxy("Shrub", [(0, 0, 0, 0.56, 0.55, 0x608944)])
for x, y, z, w, h, d, a in plan["bushes"]:
    ob = shrub.copy()
    ob.location = x, -z, y
    ob.rotation_euler.z = a
    ob.scale = w, d, h
    planting.objects.link(ob)
flowers = {
    "cherry": proxy(
        "Cherry",
        [
            (0, 0.73, 0, 0.46, 0.32, 0xF3C6D0),
            (-0.27, 0.63, 0, 0.33, 0.27, 0xF0B6C4),
            (0.28, 0.61, -0.11, 0.31, 0.23, 0xF7CBD5),
        ],
    ),
    "camellia": proxy(
        "Camellia",
        [
            (0, 0.46, 0, 0.51, 0.59, 0x46724B),
            (0.21, 0.86, 0.17, 0.15, 0.13, 0xDE6570),
        ],
    ),
    "rose": proxy(
        "Rose",
        [
            (0, 0.43, 0, 0.46, 0.56, 0x58783E),
            (0.16, 0.8, -0.14, 0.22, 0.21, 0xEA6676),
        ],
    ),
}
for t in plan["flowers"]:
    ob = flowers[t["species"]].copy()
    ob.location = t["x"], -t["z"], t["y"]
    ob.rotation_euler.z = t["a"]
    ob.scale = (t["height"],) * 3
    planting.objects.link(ob)
for ob in [canopy, shrub, *flowers.values()]:
    bpy.data.objects.remove(ob, do_unlink=True)
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type == "VIEW_3D":
            space = area.spaces.active
            space.shading.color_type = "VERTEX"
            space.shading.light = "STUDIO"
            space.clip_end = 4500
            space.region_3d.view_distance = 820
            space.region_3d.view_location = (0, 82, 0)
for x, z in [(0, 441)]:
    bpy.ops.mesh.primitive_cylinder_add(radius=0.23, depth=1.68, location=(x, -z, 0.84))
    ref = bpy.context.object
    ref.name = "Scale_1.68m"
    ref.hide_render = True
    ref.display_type = "WIRE"
bpy.ops.object.light_add(type="SUN", location=(-78, -48, 71))
sun = bpy.context.object
sun.rotation_euler = Vector((78, 48, -71)).to_track_quat("-Z", "Y").to_euler()
sun.data.energy = 3.36
sun.data.color = color(0xFFEBCE)
sun.data.angle = 0.028
# The same pinhole projection is used by compare.mjs. Camera local -Z
# is forward, with Three Y-up transformed to Blender Z-up.
pose = json.loads((ROOT / "cameras.json").read_text(encoding="utf-8"))["match"]
x, z, yaw, pitch, height, fov, width, frame_height = pose
bpy.ops.object.camera_add(location=(x, -z, height), rotation=(pi / 2 + pitch, 0, yaw))
scene.camera = bpy.context.object
scene.camera.name = "实拍对照 · 西南大门"
scene.camera.data.sensor_fit = "VERTICAL"
scene.camera.data.lens = scene.camera.data.sensor_height / (2 * tan(fov * pi / 360))
scene.camera.data.clip_end = 1650
scene.render.resolution_x = width
scene.render.resolution_y = frame_height
scene.render.resolution_percentage = 100
bpy.context.preferences.filepaths.save_version = 0
if not studio:
    bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / "厦门理工学院.blend"), compress=True)
    (OUT / "layout.json").write_text(json.dumps(payload, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
print("XMUT", len(places), "placements,", sum(counts.values()), "triangles")
