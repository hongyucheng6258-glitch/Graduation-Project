"""Validate uncompressed Blender buffers before quantizing them."""


def validate_raw_glb(glb, looks=False):
    """Check the actual float payload before packing can quantize invalid values."""
    import json
    import math
    import struct

    data = glb.read_bytes()
    size = struct.unpack_from("<I", data, 12)[0]
    doc = json.loads(data[20 : 20 + size])
    binary = memoryview(data)[28 + size :]
    variants = sorted(node.get("extras", {}).get("look", -1) for node in doc["nodes"] if "mesh" in node)
    if looks and variants != list(range(4)):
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
