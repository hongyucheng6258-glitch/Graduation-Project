"""Fit a review camera and check inferred building footprints. No network required."""

import argparse
import json
from math import cos, sin, degrees, radians, tan
from pathlib import Path

import geopandas as gpd
import numpy as np
from scipy.optimize import least_squares
from shapely import affinity, box, union_all
from shapely.geometry import Polygon

ROOT = Path(__file__).resolve().parents[2] / "web/frontend/student"
INPUT = ROOT / "src/features/xmut"
REFERENCE = "https://www.xmut.edu.cn/__local/7/50/39/610BD36CB20471728352947AE90_0E2A3A7C_14B405.jpg?e=.jpg"
W, H = 1127, 720


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def camera(manifest):
    # Manually selected pillar corners, left to right. Source pixels are
    # normalised to a 1127 x 720 image. No scale inference from one photo.
    _, gx, gz, ga = next(p for p in manifest["places"] if p[0] == "Gate")
    corners = [
        (-21.3, 0, 3.2, 47, 489),
        (-21.3, 11.4, 3.2, 57, 218),
        (-12.99, 0, 3.5, 244, 485),
        (-12.99, 14.79, 3.5, 251, 121),
        (-10.81, 0, 3.5, 289, 485),
        (-10.81, 14.79, 3.5, 294, 121),
        (10.81, 0, 3.5, 839, 480),
        (10.81, 14.79, 3.5, 828, 116),
        (12.99, 0, 3.5, 885, 480),
        (12.99, 14.79, 3.5, 871, 116),
        (21.3, 0, 3.2, 1085, 479),
        (21.3, 11.4, 3.2, 1068, 210),
    ]
    check = []
    for style, u, v in [("seal", 1037, 295), ("gold", 562, 222)]:
        _, _, x, y, z, *_ = next(s for s in manifest["signs"] if s[0] == "Gate" and s[-1] == style)
        check.append((x, y, z, u, v))

    # Pin the camera height to the walking view above the gate plaza.
    # A single frontal image barely constrains height and focal length together.
    eye = 1.67 + 0.11

    def errors(p, controls):
        x, z, yaw, pitch, fov = p
        u, h, v, px, py = np.array(controls).T
        dx = gx + u * cos(ga) + v * sin(ga) - x
        dz = gz + v * cos(ga) - u * sin(ga) - z
        dy = h - eye
        sx = cos(yaw) * dx - sin(yaw) * dz
        ahead = -sin(yaw) * dx - cos(yaw) * dz
        sy = cos(pitch) * dy - sin(pitch) * ahead
        depth = sin(pitch) * dy + cos(pitch) * ahead
        f = H / 2 / tan(radians(fov) / 2)
        return np.stack([W / 2 + f * sx / depth - px, H / 2 - f * sy / depth - py], axis=1)

    fit = least_squares(
        lambda p: errors(p, corners).ravel(),
        [-2, 462, -0.066, 0.10, 48],
        bounds=([-9, 450, -0.4, -0.05, 28], [9, 485, 0.4, 0.38, 68]),
        loss="soft_l1",
        f_scale=5,
    )
    if not fit.success:
        raise ValueError(fit.message)
    rms = float(np.mean(np.sum(errors(fit.x, corners) ** 2, axis=1)) ** 0.5)
    checks = np.linalg.norm(errors(fit.x, check), axis=1)
    return dict(
        reference=REFERENCE,
        camera=[*np.round(fit.x[:4], 7), eye, round(fit.x[4], 7), W, H],
        controls=len(corners),
        rmsPx=round(rms, 2),
        checkSealPx=round(checks[0], 2),
        checkTitlePx=round(checks[1], 2),
    )


def footprints(manifest, out):
    survey = read(INPUT / "survey.json")
    lat, lon = survey["origin"]
    angle = survey["rotation"]
    crs = f"+proj=aeqd +lat_0={lat} +lon_0={lon} +datum=WGS84 +units=m"

    def projected(shape):
        # Campus +Z points southwest. East and north form a right-handed basis.
        c, s = cos(angle), sin(angle)
        return affinity.affine_transform(shape, [c, -s, -s, -c, 0, 0])

    def rect(x, z, w, d, a):
        return affinity.translate(
            affinity.rotate(box(-w / 2, -d / 2, w / 2, d / 2), -degrees(a), origin=(0, 0)),
            x,
            z,
        )

    shapes = []
    labels = []
    for key, x, z, a in manifest["places"]:
        if key not in ("Third", "PhaseSix", "Apartments"):
            continue
        building = union_all([rect(*solid) for solid in manifest["solids"][key]])
        shapes.append(
            projected(affinity.translate(affinity.rotate(building, -degrees(a), origin=(0, 0)), x, z))
        )
        labels.append(key)
    buildings = gpd.GeoDataFrame(
        dict(kit=labels, status=["estimated"] * len(labels)), geometry=shapes, crs=crs
    )
    if labels.count("Third") != 7 or labels.count("PhaseSix") != 1:
        raise ValueError("Review the residence plan")
    sites = gpd.GeoSeries(
        [projected(Polygon(s["outline"], s.get("holes"))) for s in survey["sites"]],
        crs=crs,
    )
    obstructions = sites.make_valid().union_all()
    if not buildings.is_valid.all() or buildings.intersection(obstructions).area.sum() > 0.01:
        raise ValueError("Overlap with a mapped building")
    gaps = [p.distance(q) for i, p in enumerate(shapes) for q in shapes[:i]]
    if min(gaps) <= 0:
        raise ValueError("Overlapping apartment blocks")
    apt = shapes[labels.index("PhaseSix")]
    distances = {
        s["kit"]: round(apt.distance(sites[i]), 2)
        for i, s in enumerate(survey["sites"])
        if s.get("kit") in ("Gym", "Arena", "Residence")
    }
    fields = [projected(Polygon(s["outline"])) for s in survey["fields"] if s["kind"] == "track"]
    distances["track"] = round(min(apt.distance(field) for field in fields), 2)
    (out / "residences.geojson").write_text(buildings.to_crs(4326).to_json(drop_id=True))
    return dict(
        estimatedBlocks=len(shapes),
        minPairGapMetres=round(min(gaps), 2),
        modelGapsMetres=distances,
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("out", type=Path)
    out = parser.parse_args().out
    out.mkdir(exist_ok=True, parents=True)
    manifest = read(ROOT / "public/models/xmut/layout.json")
    entry = camera(manifest)
    data = dict(gate=entry, layout=footprints(manifest, out))
    (out / "cameras.json").write_text(json.dumps(dict(match=entry["camera"])))
    encoded = json.dumps(data, indent=2)
    (out / "calibration.json").write_text(encoded)
    print(encoded)


if __name__ == "__main__":
    main()
