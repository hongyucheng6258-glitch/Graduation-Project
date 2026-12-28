"""Small metre-based Blender modelling tools. Design space is Three.js (+Y up, +Z front)."""

from collections import defaultdict
from math import cos, sin, tau

import bpy
from mathutils import Vector as V
from mathutils.bvhtree import BVHTree


def rgb(hexcode):
    def linear(v):
        c = v / 255
        return c / 12.92 if c < 0.04045 else ((c + 0.055) / 1.055) ** 2.4

    return tuple(linear((hexcode >> n) & 255) for n in (16, 8, 0))


def blender(p):
    x, y, z = p
    return (x, -z, y)


def material(name, tint, rough=0.7, metal=0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.diffuse_color = (*rgb(tint), 1.0)
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = mat.diffuse_color
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    mat.use_backface_culling = True
    return mat


class Batch:
    """Join like surfaces during modelling, preserving UV seams and vertex tint."""

    def __init__(self):
        self.verts, self.uv, self.colors = [], [], []
        self.faces, self.smooth = [], []

    def vertex(self, p, uv, tint):
        self.verts.append(blender(p))
        self.uv.append(uv)
        if isinstance(tint, (float, int)):
            tint = (tint, tint, tint)
        self.colors.append(tint)
        return len(self.verts) - 1

    def face(self, ids, smooth=False):
        self.faces.append(ids)
        self.smooth.append(smooth)

    def quad(self, a, b, c, d, tint=1, uv=None):
        if uv is None:
            uv = ((0, 0), (1, 0), (1, 1), (0, 1))
        self.face([self.vertex(p, t, tint) for p, t in zip((a, b, c, d), uv)])

    def box(self, center, size, tint=1, angle=0):
        w, h, depth = size
        c, s = cos(angle), sin(angle)
        x, y, z = center
        v = [
            (x + (i * w * c + k * depth * s) * 0.5, y + j * h * 0.5, z + (k * depth * c - i * w * s) * 0.5)
            for k in (-1, 1)
            for j in (-1, 1)
            for i in (-1, 1)
        ]
        for a, b, e, d in [
            (4, 5, 7, 6),
            (1, 0, 2, 3),
            (5, 1, 3, 7),
            (0, 4, 6, 2),
            (6, 7, 3, 2),
            (0, 1, 5, 4),
        ]:
            self.quad(v[a], v[b], v[e], v[d], tint)

    def profile(self, rings, tint=1, wrap=1.0, smooth=False, caps=True):
        """Loft a closed profile. Ring winding points towards the next station."""
        start = len(self.verts)
        n = len(rings[0])
        for j, row in enumerate(rings):
            for i in range(n + 1):
                color = tint(j, i % n) if callable(tint) else tint
                k = self.vertex(row[i % n], (i * wrap / n, j / (len(rings) - 1)), color)
                if j and i:
                    self.face((k - n - 2, k - n - 1, k, k - 1), smooth)
        if caps:
            self.face(list(reversed(range(start, start + n))))
            end = len(self.verts) - n - 1
            self.face(list(range(end, end + n)))

    def tube(self, points, radii, tint=1, sides=8, relief=None, wrap=1, caps=True):
        path = [V(p) for p in points]
        axis = None
        rings = []
        for j, p in enumerate(path):
            tangent = (path[min(len(path) - 1, j + 1)] - path[max(0, j - 1)]).normalized()
            if axis is None:
                axis = tangent.orthogonal().normalized()
            axis = (axis - tangent * tangent.dot(axis)).normalized()
            span = tangent.cross(axis)
            radius = radii[j] if isinstance(radii, (tuple, list)) else radii

            def point(a):
                r = radius * (relief(j, a) if relief else 1)
                return p + (axis * cos(a) + span * sin(a)) * r

            rings.append([point(tau * i / sides) for i in range(sides)])
        self.profile(rings, tint, wrap, True, caps)

    def make(self, collection, name, mat):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.verts, [], self.faces)
        mesh.update()
        mesh.polygons.foreach_set("use_smooth", self.smooth)
        uv = mesh.uv_layers.new(name="UVMap")
        uv.data.foreach_set("uv", [u for loop in mesh.loops for u in self.uv[loop.vertex_index]])
        attr = mesh.color_attributes.new(name="Tint", type="BYTE_COLOR", domain="POINT")
        attr.data.foreach_set("color", [v for c in self.colors for v in (*c, 1.0)])
        mesh.color_attributes.active_color = attr
        mesh.materials.append(mat)
        obj = bpy.data.objects.new(name, mesh)
        collection.objects.link(obj)
        return obj


class Asset:
    def __init__(self, name, origin=(0, 0, 0), yaw=0):
        self.collection = bpy.data.collections.new(name)
        bpy.context.scene.collection.children.link(self.collection)
        self.origin = origin
        self.yaw = yaw
        self.batches = defaultdict(Batch)

    def __getitem__(self, name):
        return self.batches[name]

    def finish(self, palette):
        for name, batch in self.batches.items():
            if not batch.verts:
                continue
            mat = palette[name.split(".")[0]]
            obj = batch.make(self.collection, self.collection.name + "-" + name.replace(".", "-"), mat)
            obj.location = blender(self.origin)
            obj.rotation_euler.z = self.yaw


def bake_occlusion(collection, opaque, receivers):
    """Bake short-range contact shadows, independent of the sun angle, into Tint."""
    verts, faces = [], []
    for obj in collection.objects:
        if obj.active_material.name not in opaque:
            continue
        mesh = obj.data
        off = len(verts)
        verts.extend(v.co[:] for v in mesh.vertices)
        faces.extend(tuple(v + off for v in f.vertices) for f in mesh.polygons)
    bvh = BVHTree.FromPolygons(verts, faces)
    directions = [V((cos(a * 2.4), sin(a * 2.4), 0.55 + (a % 3) * 0.45)).normalized() for a in range(7)]
    for obj in collection.objects:
        if obj.active_material.name not in receivers:
            continue
        mesh = obj.data
        data = mesh.color_attributes["Tint"].data
        # A face centre displaced slightly toward each corner avoids self intersections.
        weights = [1.0] * len(data)
        for poly in mesh.polygons:
            n = poly.normal
            u = n.orthogonal().normalized()
            v = n.cross(u)
            rays = [u * r.x + v * r.y + n * r.z for r in directions]
            for k in poly.vertices:
                start = mesh.vertices[k].co.lerp(poly.center, 0.065) + n * 0.012
                occ = 0
                for ray in rays:
                    d = bvh.ray_cast(start, ray, 0.85)[3]
                    if d is not None:
                        occ += 1.0 - d / 0.85
                weights[k] = min(weights[k], 1.0 - 0.76 * occ / len(rays))
        for i, weight in enumerate(weights):
            data[i].color = (*(c * weight for c in data[i].color[:3]), 1.0)


def sculpt_bole(obj):
    """Fuse intersecting limbs, preserve thin growth as separate sweep meshes."""
    import bmesh

    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    mesh = obj.data
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.remove_doubles(bm, verts=list(bm.verts), dist=0.0005)
    bm.to_mesh(mesh)
    bm.free()
    mesh.remesh_voxel_size = 0.046
    mesh.use_remesh_preserve_volume = True
    bpy.ops.object.voxel_remesh()
    smooth = obj.modifiers.new("Blend forks", "SMOOTH")
    smooth.factor, smooth.iterations = 0.74, 7
    bpy.ops.object.modifier_apply(modifier=smooth.name)
    reduce = obj.modifiers.new("Preserve silhouette", "DECIMATE")
    reduce.ratio = min(1.0, 12000 / sum(len(f.vertices) - 2 for f in mesh.polygons))
    bpy.ops.object.modifier_apply(modifier=reduce.name)
    mesh = obj.data
    mesh.validate()
    mesh.update()
    # Project bark at physical scale. Avoid stretching across branch forks or root flares.
    uv = mesh.uv_layers.active or mesh.uv_layers.new(name="UVMap")
    for face in mesh.polygons:
        face.use_smooth = True
        axis = max(range(3), key=lambda i: abs(face.normal[i]))
        for k in face.loop_indices:
            x, y, z = mesh.vertices[mesh.loops[k].vertex_index].co
            uv.data[k].uv = ((y if axis == 0 else x) * 0.81, (z if axis != 2 else y) * 0.78)
    tint = mesh.color_attributes.get("Tint") or mesh.color_attributes.new(
        name="Tint", type="BYTE_COLOR", domain="POINT"
    )
    mesh.color_attributes.active_color = tint
    for v in mesh.vertices:
        x, y, z = v.co
        shade = (0.6 + min(0.38, z * 0.2)) * (0.92 + 0.05 * sin(11 * x + 3 * z) + 0.026 * cos(18 * y - 7 * z))
        tint.data[v.index].color = (shade, shade, shade, 1.0)
    obj.select_set(False)
