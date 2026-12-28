"""Bake diffuse sky visibility and one bounce into the existing per-corner tints."""

from array import array

import bpy


def bake_daylight(scene, templates, places):
    # Bake kits in their surveyed positions, then return them to the individual
    # GLB origins. Never bake the direct sun: the browser projects that shadow.
    anchors = {}
    for key, x, z, a in places:
        anchors.setdefault(key, (x, z, a))
    targets = []
    for key, objects in templates.items():
        for obj in objects:
            if key not in anchors or obj.name.endswith("_LOD2"):
                obj.hide_render = True
                continue
            x, z, a = anchors[key]
            obj.location = x, -z, 0
            obj.rotation_euler.z = a
            if obj.name.endswith("_wall_LOD0") and key not in ("Shuttle", "Stop", "Stand"):
                targets.append(obj)
    world = bpy.data.worlds.new("Diffuse sky")
    world.color = (1, 1, 1)
    scene.world = world
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 48
    scene.cycles.max_bounces = 2
    scene.cycles.diffuse_bounces = 1
    scene.cycles.use_denoising = False
    scene.cycles.seed = 600
    bpy.ops.mesh.primitive_plane_add(size=3100, location=(0, 0, -0.18))
    floor = bpy.context.object
    soil = bpy.data.materials.new("Bounce")
    soil.diffuse_color = (0.22, 0.235, 0.18, 1)
    floor.data.materials.append(soil)
    bpy.ops.object.select_all(action="DESELECT")
    for obj in targets:
        obj.select_set(True)
        colors = obj.data.color_attributes
        colors.active_color = colors.new(name="Sky", type="FLOAT_COLOR", domain="POINT")
    bpy.context.view_layer.objects.active = targets[0]
    result = bpy.ops.object.bake(
        type="DIFFUSE",
        pass_filter={"DIRECT", "INDIRECT"},
        target="VERTEX_COLORS",
        use_clear=True,
        use_selected_to_active=False,
    )
    if "FINISHED" not in result:
        raise RuntimeError("Cycles daylight bake failed")
    samples = 0
    for obj in targets:
        mesh = obj.data
        layers = mesh.color_attributes
        daylight = array("f", [0]) * (len(mesh.vertices) * 4)
        tint = array("f", [0]) * len(daylight)
        layers["Sky"].data.foreach_get("color", daylight)
        layers["Tint"].data.foreach_get("color", tint)
        # Corner rays can lie just inside adjoining wall panels. Limit their
        # contribution and blend with the face mean to avoid dark pinholes.
        for polygon in mesh.polygons:
            indices = polygon.vertices[:]
            values = [min(1.0, max(0, daylight[4 * i + 1]) * 1.52) for i in indices]
            mean = sum(values) / len(values)
            for i, value in zip(indices, values):
                illumination = round(12 * (0.38 * value + 0.62 * mean)) / 12
                for channel in range(3):
                    tint[4 * i + channel] *= 0.57 + 0.43 * illumination
        layers["Tint"].data.foreach_set("color", tint)
        layers.remove(layers["Sky"])
        layers.active_color = layers["Tint"]
        layers.render_color_index = 0
        mesh.update()
        samples += len(mesh.vertices)
    bpy.data.objects.remove(floor, do_unlink=True)
    bpy.data.materials.remove(soil)
    for objects in templates.values():
        for obj in objects:
            obj.location = (0, 0, 0)
            obj.rotation_euler.z = 0
            obj.hide_render = False
    world.color = (0.27, 0.32, 0.41)
    print("Daylight baked", len(targets), "kits", samples, "vertex samples", flush=True)
