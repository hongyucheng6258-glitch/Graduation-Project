"""Bake a repeatable tangent-space relief atlas for the web and the Blender preview."""

import bpy
import numpy as np
from math import tau

NAME = "Campus relief"


def bake():
    # Work at double resolution before filtering the normal and cavity channels.
    size = 1024
    rng = np.random.default_rng(492)
    y, x = np.indices((size, size)) * (tau / size)
    grain = rng.standard_normal(x.shape)

    def noise(scale):
        q = np.fft.fftfreq(size) ** 2
        return np.fft.ifft2(np.fft.fft2(grain) * np.exp(-(q[:, None] + q[None, :]) * scale**2)).real * scale

    small, broad, cloud = noise(6), noise(32), noise(88)
    # Pores and fine lines. Three different weaves occupy the other quadrants.
    skin = 0.44 * small - 1.6 * np.maximum(0, small - 0.65) ** 2 + 0.17 * grain + broad * 0.29
    warp = x * 91 + 0.19 * broad + 0.52 * np.sin(y * 5)
    weft = y * 126 + 0.14 * broad
    ribs = np.cos(warp + 1.35 * np.sin(weft * 0.5)) + 0.43 * np.cos(weft) + 0.15 * small
    twill = np.cos(144 * x + 78 * y + 0.28 * small) + 0.4 * np.cos(123 * y) + 0.26 * grain
    poplin = np.cos(115 * x) * np.cos(142 * y) + 0.18 * small + 0.14 * grain

    def tile(weave, cloth):
        f = y + 0.13 * np.sin(4 * x) + 0.035 * np.cos(7 * x + 3 * y)
        folds = np.sin(6 * f + 2 * x) - 0.52 * np.cos(11 * f + 3 * x) + 0.27 * np.cos(23 * f + x)
        folds *= 0.55 + 0.45 * np.cos(x * 2 - y)
        h = weave + cloth * (7 * folds + 0.74 * cloud)
        du, dv = [np.roll(h, 1, i) - np.roll(h, -1, i) for i in [1, 0]]
        nz = np.sqrt(du * du + dv * dv + 4)
        values = np.stack(
            [
                0.5 + 0.48 * du / nz,
                0.5 + 0.48 * dv / nz,
                0.52 + 0.092 * weave + 0.09 * folds * cloth + 0.029 * cloud,
            ],
            axis=-1,
        )
        return values.reshape(size // 2, 2, size // 2, 2, 3).mean(axis=(1, 3))

    data = np.ones((size, size, 4), dtype=np.float32)
    for i, weft in enumerate([skin, ribs, twill, poplin]):
        u, v = (i % 2) * 512, (i // 2) * 512
        data[v : v + 512, u : u + 512, :3] = np.clip(tile(weft, i != 0), 0, 1)
    image = bpy.data.images.new(NAME, width=size, height=size, alpha=False)
    image.colorspace_settings.name = "Non-Color"
    image.pixels.foreach_set(data.ravel())
    image.pack()
    return image


def preview(mat):
    image = bake()
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    bsdf = nodes["Principled BSDF"]
    bsdf.location = (280, 300)
    nodes["Material Output"].location = (595, 300)
    zone = next(n for n in nodes if n.bl_idname == "ShaderNodeSeparateXYZ")

    def calc(op, x, y, left, top):
        n = nodes.new("ShaderNodeMath")
        n.operation = op
        n.location = (left, top)
        links.new(x, n.inputs[0])
        n.inputs[1].default_value = y
        return n.outputs[0]

    direct = calc("COMPARE", zone.outputs[0], 0.125, -740, -550)
    direct.node.inputs[2].default_value = 0.02
    amount = calc("MULTIPLY", direct, 0.095, -515, -550)
    links.new(amount, bsdf.inputs["Subsurface Weight"])
    bsdf.inputs["Subsurface Scale"].default_value = 0.0024
    rough = calc("MULTIPLY", direct, -0.245, -515, -730)
    links.new(calc("ADD", rough, 0.77, -281, -685), bsdf.inputs["Roughness"])
    tex = nodes.new("ShaderNodeTexImage")
    tex.location = (-500, -1030)
    tex.image = image
    tex.projection = "BOX"
    tex.projection_blend = 0.55
    scale = nodes.new("ShaderNodeVectorMath")
    scale.operation = "SCALE"
    scale.location = (-700, -1050)
    scale.inputs["Scale"].default_value = 4
    links.new(
        next(n for n in nodes if n.bl_idname == "ShaderNodeTexCoord").outputs["Object"], scale.inputs[0]
    )
    links.new(scale.outputs[0], tex.inputs["Vector"])
    separate = nodes.new("ShaderNodeSeparateColor")
    separate.location = (-175, -960)
    links.new(tex.outputs[0], separate.inputs[0])
    relief = nodes.new("ShaderNodeBump")
    relief.location = (41, -650)
    relief.inputs["Strength"].default_value = 0.3
    relief.inputs["Distance"].default_value = 0.0006
    links.new(separate.outputs[2], relief.inputs["Height"])
    links.new(relief.outputs[0], bsdf.inputs["Normal"])


def relax():
    # A periodic swatch under biaxial compression. Relax neighbour distances in
    # local pattern coordinates offline, then transfer the buckling to the garment.
    global swatch
    n = 48
    y, x = np.indices((n, n))
    z = 0.16 * np.sin((y * 4 + x) * tau / n) + 0.056 * np.cos((x * 3 - y * 7) * tau / n)
    z += np.random.default_rng(82).normal(0, 0.014, z.shape)
    displacement = np.stack((x * 0.0, y * 0.0, z), axis=2)
    velocity = np.zeros_like(displacement)
    edges = [(1, 0), (0, 1), (1, 1), (-1, 1), (0, 2), (2, 0)]
    for step in range(95):
        force = np.zeros_like(displacement)
        compress = min(1, step / 40)
        for dx, dy in edges:
            delta = np.roll(displacement, (-dy, -dx), (0, 1)) - displacement
            delta += np.array([dx * (1 - 0.014 * compress), dy * (1 - 0.072 * compress), 0])
            rest = np.hypot(dx, dy)
            stress = 1 - rest / np.maximum(0.01, np.linalg.norm(delta, axis=2))
            f = delta * stress[:, :, None] * (1 if rest < 2 else 0.13)
            force += f - np.roll(f, (dy, dx), (0, 1))
        velocity = 0.835 * velocity + 0.15 * force
        displacement += velocity
    swatch = displacement[:, :, 2] * 2.3


def drape(u, v):
    y, x = (v % 1) * len(swatch), (u % 1) * len(swatch)
    a, b = int(y), int(x)
    f, g = y - a, x - b
    c, d = (a + 1) % len(swatch), (b + 1) % len(swatch)
    return float(
        (1 - f) * ((1 - g) * swatch[a, b] + g * swatch[a, d])
        + f * ((1 - g) * swatch[c, b] + g * swatch[c, d])
    )
