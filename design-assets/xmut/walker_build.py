"""Build all four walker tiers, props and the optional editable animation studio."""

import json
import os
import shutil
import struct
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

HERE = Path(__file__).resolve().parent
STUDIO = HERE.parent / "campus-blender"
PUBLIC = HERE.parents[1] / "web/frontend/student/public/models"
sys.path.insert(0, str(STUDIO))
from glb_validation import validate_raw_glb

BLENDER = os.getenv("BLENDER", "blender")
PACK = os.getenv("GLTFPACK", "gltfpack")


def pack(src, target, ratio, error, ceiling):
    subprocess.run(
        [
            PACK,
            "-i",
            str(src),
            "-o",
            str(target),
            "-si",
            str(ratio),
            "-sv",
            "-se",
            str(error),
            "-cc",
            "-ke",
            "-kn",
            "-km",
            "-kv",
            "-vpf",
            "-vtf",
            "-vp",
            "16",
        ],
        check=True,
    )
    data = target.read_bytes()
    doc = json.loads(data[20 : 20 + struct.unpack_from("<I", data, 12)[0]])
    counts = [doc["accessors"][p["indices"]]["count"] // 3 for m in doc["meshes"] for p in m["primitives"]]
    if len(counts) != 4 or min(counts) < 3000 or max(counts) > ceiling:
        raise ValueError((target.name, counts))
    print(target.name, counts, len(data))


def build():
    with TemporaryDirectory() as stage:
        folder = Path(stage)
        out = folder / "walker"
        out.mkdir()
        env = dict(
            os.environ,
            CAMPUS_STUDIO_BLEND=str(folder / "studio.blend"),
            WALKER_OUTPUT=str(out),
            WALKER_CLIPS=str(folder / "strides.json"),
        )
        command = [BLENDER, "-b", "--factory-startup", "-t", "5", "--python-exit-code", "1", "-P"]
        subprocess.run(
            [*command, str(STUDIO / "make.py"), "--", "generate", stage, "atelier"], check=True, env=env
        )
        for kind in ["student", "denim", "cream"]:
            name = f"atelier-{kind}"
            hero = folder / (name + ".glb")
            lite = folder / (name + "-mid.glb")
            validate_raw_glb(hero, looks=True)
            validate_raw_glb(lite, looks=True)
            pack(hero, folder / ("final-" + hero.name), 0.705, 0.0009, 56000)
            pack(lite, folder / ("final-" + lite.name), 0.16, 0.006, 13000)
            pack(lite, out / ("far-" + kind + ".glb"), 0.088, 0.016, 8300)
        subprocess.run([*command, str(HERE / "walker.py")], check=True, env=env)
        shutil.copyfile(folder / "strides.json", PUBLIC.parents[1] / "src/features/xmut/strides.json")
        for binary in folder.glob("final-*.glb"):
            shutil.copyfile(binary, PUBLIC / "campus" / binary.name[6:])
        for binary in out.glob("*.glb"):
            shutil.copyfile(binary, PUBLIC / "walker" / binary.name)


if __name__ == "__main__":
    build()
