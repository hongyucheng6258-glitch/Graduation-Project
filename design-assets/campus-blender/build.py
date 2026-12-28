"""Generate or re-export the plaza. Requires Blender 4.5 and gltfpack 0.23."""

import argparse
import os
import shutil
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory


def validate_atelier(glb):
    """Check the actual float payload before packing can quantize invalid values."""
    import json
    import math
    import struct

    data = glb.read_bytes()
    size = struct.unpack_from("<I", data, 12)[0]
    doc = json.loads(data[20 : 20 + size])
    binary = memoryview(data)[28 + size :]
    variants = sorted(node.get("extras", {}).get("look", -1) for node in doc["nodes"] if "mesh" in node)
    if variants != list(range(4)):
        raise ValueError(f"{glb.name}: missing or duplicate studio looks")
    for view in doc["bufferViews"]:
        # Check all components, including the sparse morph payload, below.
        if view.get("byteOffset", 0) + view["byteLength"] > len(binary):
            raise ValueError(f"{glb.name}: truncated buffer view")
    for i, a in enumerate(doc["accessors"]):
        if a["componentType"] != 5126:
            continue
        width = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}[a["type"]]
        blocks = [(a, a["count"])] if "bufferView" in a else []
        if "sparse" in a:
            sparse = a["sparse"]
            blocks.append((sparse["values"], sparse["count"]))
        for block, count in blocks:
            view = doc["bufferViews"][block["bufferView"]]
            start = view.get("byteOffset", 0) + block.get("byteOffset", 0)
            stride = view.get("byteStride", width * 4)
            values = binary[start : start + count * stride].cast("f")
            if not all(map(math.isfinite, values)):
                raise ValueError(f"{glb.name}: non-finite value in accessor {i}")


HERE = Path(__file__).resolve().parent
OUTPUT = HERE.parents[1] / "web/frontend/student/public/models/campus"
parser = argparse.ArgumentParser()
parser.add_argument("--generate", action="store_true", help="Recreate the .blend from the modelling scripts")
parser.add_argument(
    "--replace", action="store_true", help="Allow overwriting an existing .blend when generating"
)
projects = parser.add_mutually_exclusive_group()
projects.add_argument(
    "--atelier", action="store_true", help="Use the fifth-stage wardrobe and lighting studio"
)
projects.add_argument("--borders", action="store_true", help="Use the understory project")
projects.add_argument("--cast", action="store_true", help="Use the portrait and motion studio")
projects.add_argument("--habitat", action="store_true", help="Use the student and tree project")
projects.add_argument("--districts", action="store_true", help="Use the four-building Blender project")
args = parser.parse_args()
sources = {
    "borders": "林下花境.blend",
    "atelier": "光影与服饰.blend",
    "cast": "校园人物与动作.blend",
    "habitat": "人物与林荫.blend",
    "districts": "校园建筑群.blend",
}
project = next((key for key in sources if getattr(args, key)), "plaza")
source = HERE / sources.get(project, "梧桐广场.blend")
if args.generate and source.exists() and not args.replace:
    parser.error("Back up hand edits and pass --replace to recreate the existing .blend")
if not args.generate and not source.exists():
    parser.error("No .blend found. Use --generate first.")
blender = (
    os.getenv("BLENDER")
    or shutil.which("blender")
    or next(
        (
            str(d / "Blender.app/Contents/MacOS/Blender")
            for d in [Path.home() / "Applications", Path("/Applications")]
            if (d / "Blender.app").exists()
        ),
        "blender",
    )
)
pack = os.getenv("GLTFPACK") or shutil.which("gltfpack")
command = [pack] if pack else ["npm", "exec", "--yes", "--package=gltfpack@0.23.0", "--", "gltfpack"]
with TemporaryDirectory() as tmp:
    subprocess.run(
        [
            blender,
            "-b",
            "--factory-startup",
            "-t",
            "5",
            "--python-exit-code",
            "1",
            "-P",
            str(HERE / "make.py"),
            "--",
            "generate" if args.generate else "export",
            tmp,
            project,
        ],
        check=True,
    )
    compact = Path(tmp) / "compact"
    compact.mkdir()
    for raw in sorted(Path(tmp).glob("*.glb")):
        if args.atelier:
            validate_atelier(raw)
        target = compact / raw.name
        subprocess.run(
            [
                *command,
                "-i",
                str(raw),
                "-o",
                str(target),
                *(
                    [
                        "-si",
                        "0.16" if args.atelier else "0.27",
                        "-sv",
                        "-se",
                        "0.006" if args.atelier else "0.0035",
                    ]
                    if raw.stem.endswith("-mid")
                    else ["-si", "0.72", "-sv", "-se", "0.0009"] if args.atelier else []
                ),
                "-cc",
                *(["-ke"] if args.cast or args.atelier else []),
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
        print(target.name, target.stat().st_size)
    if args.atelier:
        basis = os.getenv("BASISU") or shutil.which("basisu")
        if not basis:
            import platform

            arch = {"aarch64": "arm64", "x86_64": "x64", "amd64": "x64"}.get(
                platform.machine().lower(), platform.machine().lower()
            )
            system = {"windows": "win32"}.get(platform.system().lower(), platform.system().lower())
            encoder = [
                "npm",
                "exec",
                "--yes",
                "--package=@gpu-tex-enc/basis@1.16.4",
                "--",
                f"basisu-{system}-{arch}",
            ]
        else:
            encoder = [basis]
        subprocess.run(
            [
                *encoder,
                "-ktx2",
                "-uastc",
                "-uastc_level",
                "1",
                "-uastc_rdo_l",
                "1",
                "-linear",
                "-mipmap",
                "-mip_linear",
                "-no_multithreading",
                "-file",
                str(Path(tmp) / "relief.png"),
                "-output_file",
                str(compact / "relief.ktx2"),
            ],
            check=True,
        )
    for asset in compact.iterdir():
        shutil.copyfile(asset, OUTPUT / asset.name)
