"""Limestone portal, folded sun screens, reading galleries and roof lantern."""

from math import cos
from random import Random

from meshkit import Asset, bake_occlusion, rgb


def library(palette):
    asset = Asset("library-hall", (34, 0, -5), -1.02)
    rng = Random(17)
    stone, steel, wood, lights, inner = [
        asset[k] for k in ("Limestone", "Mullion", "HoneyOak", "Luminaire", "Joinery")
    ]
    detail, brass = asset["Joinery.detail"], asset["Bronze.detail"]
    # The opaque shell and operable doors stay under game control.
    bay = 2.04
    inner.box((0, 8.08, 5.98), (41.4, 16, 0.22), rgb(0x37322E))
    for side in [-1, 1]:
        for k in (2, 6, 10):
            x = side * k * bay
            steel.box((x, 2.55, 7.65), (0.62, 5.1, 0.84))
            for dx in [-0.246, 0.246]:
                brass.box((x + dx, 2.53, 8.081), (0.038, 4.98, 0.033))
        # Deep reveals wrap around both ends of the facade.
        for j in range(10):
            stone.box((side * 20.66, 0.779 + j * 1.55, 7.26), (0.82, 1.535, 3.35), rng.uniform(0.89, 1))
        for j in range(4):
            x = side * (j + 1.5) * 2 * bay
            inner.box((x, 1.03, 6.94), (2.93, 0.087, 0.65), rgb(0xC39763))
            for d in [-1.15, 1.15]:
                steel.box((x + d, 0.55, 6.94), (0.065, 0.92, 0.47))
                brass.box((x + d, 1.25, 6.9), (0.025, 0.42, 0.03))
                lights.box((x + d, 1.47, 6.89), (0.48, 0.084, 0.16))
        # Flat background, with real furniture, jambs and lighting in front of it.
        x1, x2 = sorted((side * 4.08, side * 20.4))
        asset["Reading"].quad(
            (x1, 0.075, 6.12),
            (x2, 0.075, 6.12),
            (x2, 5, 6.12),
            (x1, 5, 6.12),
            uv=[(0, 0), (1, 0), (1, 1), (0, 1)] if side < 0 else [(1, 0), (0, 0), (0, 1), (1, 1)],
        )
        # Rounded, continuous blond-wood blades with a staggered kick outwards.
        for i in range(19):
            x = side * (3.63 + i * 0.873)
            bend = 9.04 + 0.19 * cos(x * 0.42)
            stations = [
                (5.49, 0),
                (bend - 0.14, 0),
                (bend, 0.025),
                (bend + 0.12, 0.088),
                (bend + 0.81, 0.535),
                (bend + 0.92, 0.584),
                (bend + 1.08, 0.61),
                (15.46, 0.61),
            ]
            edge = [
                (-0.089, -0.361),
                (-0.109, -0.34),
                (-0.109, 0.32),
                (-0.084, 0.36),
                (0.084, 0.36),
                (0.109, 0.32),
                (0.109, -0.34),
                (0.089, -0.361),
            ]
            tone = rng.uniform(0.79, 0.995)
            wood.profile(
                [[(x + dx, h, 8.14 + z + shift) for dx, z in edge] for h, shift in stations],
                lambda j, k: tone * (0.7 if k in (0, 1, 6, 7) else 1),
            )
            for y, z in [(5.73, 7.87), (8.88, 7.87), (12.22, 8.16), (15.32, 8.16)]:
                brass.box((x, y, z), (0.103, 0.116, 2 * (z - 7.62)))
    for y, thickness, depth, z in [(5.235, 0.5, 3, 7.42), (15.97, 1, 3.6, 7.65)]:
        steel.box((0, y, z), (42, thickness - 0.04, depth - 0.088))
        for k in range(28):
            stone.box(((k - 13.5) * 1.51, y, z), (1.497, thickness, depth), rng.uniform(0.9, 1))
        steel.box((0, y - thickness / 2 - 0.047, z + 0.19), (40.61, 0.094, depth - 0.52))
    steel.box((0, 16.505, 7.6), (42.48, 0.083, 3.92))
    for k in range(13):
        wood.box((0, 4.889, 6.21 + 0.199 * k), (40.5, 0.099, 0.146), 0.69)
    colors = [rgb(v) for v in (0xC58C55, 0xA25639, 0x594436, 0xDEC199, 0x6E7774, 0xA9A397, 0x434C4A)]
    for level in range(4):
        y0 = 5.5 + (level - 1) * 3.32 if level else 0.08
        y1 = y0 + 3.32 if level else 4.91
        if level:
            inner.box((0, y0 + 0.03, 6.75), (40.72, 0.18, 1.7), rgb(0x73583F))
            steel.box((0, y0 + 0.021, 7.66), (40.8, 0.245, 0.29))
            brass.box((0, y0 + 0.032, 7.82), (40.79, 0.026, 0.038))
        pane = asset["UpperGlass" if level else "LobbyGlass"]
        for i in range(-10, 10):
            x = (i + 0.5) * bay
            if not level and abs(x) < 4.08:
                continue
            left, right = x - bay * 0.5, x + bay * 0.5
            steel.box((left, (y0 + y1) / 2, 7.67), (0.083, y1 - y0, 0.24))
            steel.box((x, y1 - 0.8, 7.66), (bay, 0.059, 0.15))
            pane.quad(
                (left, y0, 7.594), (right, y0, 7.594), (right, y1, 7.594), (left, y1, 7.594), rng.random()
            )
            if (i + level) % 4 != 1:
                lights.box((x, y1 - 0.43, 6.75), (bay * 0.89, 0.043, 0.16))
            if not level:
                continue
            if abs(x) < 4.08 or (i + level) % 4 == 2:
                inner.box((x, y0 + 0.91, 6.98), (1.88, 0.094, 0.62), rgb(0xC38A52))
                steel.box((x, y0 + 0.48, 6.98), (0.12, 0.84, 0.43))
                brass.box((x, y0 + 1.125, 6.8), (0.024, 0.38, 0.024))
                lights.box((x, y0 + 1.32, 6.8), (0.57, 0.06, 0.1))
                continue
            inner.box((left, y0 + 1.21, 6.38), (0.077, 2.24, 0.51), rgb(0xC89153))
            for j in range(5):
                shelf = y0 + 0.22 + j * 0.413
                inner.box((x, shelf, 6.42), (bay, 0.043, 0.54), rgb(0xC89153))
                if j == 4:
                    break
                u = left + 0.065
                while u < right - 0.14:
                    w, h = rng.uniform(0.048, 0.135), rng.uniform(0.2, 0.365)
                    z = rng.uniform(6.58, 6.66)
                    detail.quad(
                        (u, shelf, z),
                        (u + w, shelf, z),
                        (u + w, shelf + h, z),
                        (u, shelf + h, z),
                        rng.choice(colors),
                    )
                    u += w + rng.uniform(0.007, 0.018)
    # Service desk and a projecting bronze canopy. Two text plaques are drawn in Chinese on the web.
    for i in range(-15, 16):
        wood.box((i * 0.249, 2.55, 6.24), (0.179, 3, 0.21), 0.58 + 0.14 * cos(i * 4.21))
    for i in (-1, 0, 1):
        lights.box((i * 2.44, 3.61, 6.81), (2.1, 0.05, 0.12))
    inner.box((0, 1.49, 6.78), (4, 0.88, 0.54), rgb(0x91603D))
    stone.box((0, 1.97, 6.78), (4.14, 0.095, 0.63))
    steel.box((0, 4.53, 8.55), (11.84, 0.68, 1.92))
    brass.box((0, 4.846, 9.519), (11.9, 0.04, 0.064))
    lights.box((0, 4.177, 9.21), (11.4, 0.045, 0.078))
    for side in [-1, 1]:
        for i in range(2):
            brass.box((side * 3.97, 4.48 + i * 0.12, 9.518), (2.94, 0.017, 0.022))
    # The roof lantern and louvres match the existing raised roof volume.
    roof = asset["Mullion.roof"]
    roof.box((0, 17.71, -2), (19.72, 0.116, 6.36))
    for i in range(-9, 10):
        for side in [-1, 1]:
            x = i * 1.014
            z = -2 + 3 * side
            roof.tube([(x - 0.5, 18.57, -2), (x - 0.5, 17.78, z)], 0.043, sides=4)
            asset["Skylight.roof"].quad(
                (x - 0.48 * side, 17.78, z),
                (x + 0.48 * side, 17.78, z),
                (x + 0.48 * side, 18.56, -2),
                (x - 0.48 * side, 18.56, -2),
            )
    roof.box((0, 18.57, -2), (19.62, 0.116, 0.14))
    for i in range(4):
        x = 10.5 + i * 1.4
        roof.box((x, 17.15, 3), (0.97, 0.05, 1.09))
        for k in range(8):
            stone.box((x, 17.19, 2.55 + k * 0.127), (1, 0.035, 0.048), 0.6)
    asset.finish(palette)
    opaque = {"Limestone", "Mullion", "HoneyOak", "Bronze", "Joinery"}
    bake_occlusion(asset.collection, opaque, {"Limestone", "Mullion", "HoneyOak"})
