"""Rebuild lightweight Three.js assets. Run after assemble.py, before copying to public."""
from pathlib import Path
import bpy, os, sys
from math import pi
from mathutils import Matrix
sys.path.insert(0,str(Path(__file__).parent))
from materials import node,calc,feed
out=Path(os.environ["XMUT_ART"])/'work'
bpy.ops.wm.open_mainfile(filepath=str(out/'campus.blend'))
sc=bpy.context.scene
bpy.ops.object.select_all(action="DESELECT")
signs=[o for o in sc.objects if o.type=='MESH' and -430<o.location.y<-427 and o.name.startswith(('厦门理工学院','XIAMEN UNIVERSITY'))]
if len(signs)!=2:raise RuntimeError([o.name for o in signs])
for o in signs:
    # Keep mesh vertices in local sign coordinates. Web uses the live manifest placement.
    o.location=(0,0,.21 if '厦门' in o.name else -.757)
    o.rotation_euler.z=0
    o.name='GateGold' if '厦门' in o.name else 'GateBronze'
    o.select_set(True)
    print("web text",o.name,o.dimensions[:],len(o.data.polygons))
bpy.ops.export_scene.gltf(filepath=str(out/'letters.glb'),use_selection=True,
    export_animations=False,export_materials='NONE',export_yup=True,export_format='GLB')
if os.getenv("XMUT_LETTERS_ONLY"):
    print('Only exporting the sign.')
else:
    # Camera points down, with north (+Y here) at the top of the raster.
    # Retain occluders for AO rays. Hide the ground, water and paving themselves.
    discard=('SM_Roads_','SM_Lake_','SM_Ground_','SM_Sports_','SM_Ridges_','SM_Promenade_','湖床','主路','道路与操场','门前广场','风落香樟')
    simple=bpy.data.materials.new('Occluder')
    done=set()
    for o in sc.objects:
        if o.type!='MESH' or o.name.startswith(discard) or o in signs:
            o.hide_render=True
            continue
        o.visible_camera=False
        if o.data.name not in done:
            o.data.materials.clear()
            o.data.materials.append(simple)
            done.add(o.data.name)
    bpy.ops.mesh.primitive_plane_add(size=1300,location=(25.6,95.6,.16))
    plane=bpy.context.object
    m=bpy.data.materials.new('AO · world XZ ➝ groundField R')
    m.use_nodes=True
    plane.data.materials.append(m)
    t=m.node_tree
    ambient=node(t,'AmbientOcclusion',-795,196,Distance=15.)
    ambient.samples=4
    ambient.only_local=False
    # AO stays in the red contact channel. Neutral green and blue preserve verge/gutter masks.
    r=calc(t,-584,140,'MULTIPLY',ambient.outputs['AO'],.49)
    r=calc(t,-404,140,'ADD',r,.51)
    col=node(t,'CombineColor',-190,140)
    feed(col.inputs[0],r);feed(col.inputs[1],1.);feed(col.inputs[2],1.)
    light=node(t,'Emission',40,150,Color=col.outputs[0])
    feed(t.nodes["Material Output"].inputs["Surface"],light.outputs[0])
    bpy.ops.object.camera_add(location=(25.6,95.6,180))
    sc.camera=bpy.context.object
    sc.camera.data.type='ORTHO'
    sc.camera.data.ortho_scale=1228.8
    sc.camera.data.clip_end=500
    sc.render.engine='CYCLES'
    sc.render.resolution_x=1024;sc.render.resolution_y=1536
    sc.render.resolution_percentage=100
    sc.cycles.samples=32
    sc.cycles.use_adaptive_sampling=False
    sc.cycles.use_denoising=False
    sc.cycles.max_bounces=1
    sc.cycles.device='GPU'
    prefs=bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type='OPTIX'
    devices=prefs.get_devices_for_type('OPTIX')
    for d in devices:d.use=d.type=='OPTIX'
    if not any(d.use for d in devices):sc.cycles.device='CPU'
    sc.view_settings.view_transform='Raw'
    sc.view_settings.look='None'
    sc.render.dither_intensity=0
    sc.render.image_settings.file_format="PNG"
    sc.render.image_settings.color_depth='8'
    sc.render.image_settings.color_mode="RGB"
    sc.render.image_settings.compression=95
    sc.render.filepath=str(out/'ground-ao.png')
    bpy.ops.render.render(write_still=True)
