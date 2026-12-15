"""Check the base-layer skin of Forma's packed GLBs after welding UV seams."""
from collections import Counter
from pathlib import Path
import json
import struct
import sys


def check(path):
    blob = Path(path).read_bytes()
    length = struct.unpack_from("<I", blob, 12)[0]
    model = json.loads(blob[20 : 20 + length])
    start = length + 28

    def read(index):
        accessor = model["accessors"][index]
        view = model["bufferViews"][accessor["bufferView"]]
        width = {"VEC3": 3, "SCALAR": 1}[accessor["type"]]
        kind = {5126: "f", 5125: "I", 5123: "H"}[accessor["componentType"]]
        record = struct.Struct(f"<{width}{kind}")
        if view.get("byteStride", record.size) != record.size:
            raise ValueError("Expected a packed attribute stream")
        offset = start + view.get("byteOffset", 0) + accessor.get("byteOffset", 0)
        return list(record.iter_unpack(blob[offset : offset + accessor["count"] * record.size]))

    materials = model["materials"]
    skin = next(
        p for p in model["meshes"][0]["primitives"]
        if materials[p["material"]]["name"] == "Skin"
    )
    material = materials[skin["material"]]
    positions = read(skin["attributes"]["POSITION"])
    indices = [i for (i,) in read(skin["indices"])]
    height = max(p[1] for p in positions)
    points = [tuple(round(x / height, 5) for x in p) for p in positions]
    edges = Counter()
    for i in range(0, len(indices), 3):
        triangle = [points[k] for k in indices[i : i + 3]]
        for a, b in zip(triangle, triangle[1:] + triangle[:1]):
            edges[tuple(sorted((a, b)))] += 1
    openings = [
        edge for edge, count in edges.items()
        if count == 1 and any(.36 < y < .6 and abs(x) < .14 for x, y, z in edge)
    ]
    print(path, len(indices) // 3, "triangles,", len(openings), "open pelvic edges")
    if openings or material.get("alphaMode", "OPAQUE") != "OPAQUE" or material.get("doubleSided"):
        raise SystemExit("Expected continuous, opaque, single-sided base-layer skin")


if __name__ == "__main__":
    if not sys.argv[1:]:
        raise SystemExit("Pass one or more base-layer GLB paths")
    for file in sys.argv[1:]:
        check(file)
