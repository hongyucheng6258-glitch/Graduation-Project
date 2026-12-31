"""Run inside Blender 5.2. Five stills are bound to timeline markers 1–5."""
from pathlib import Path
import bpy,sys,os
from mathutils import Vector
from math import pi,radians
sys.path.insert(0,str(Path(__file__).parent))
from materials import node,feed,mix,rgb
out=Path(os.environ["XMUT_ART"])
assets=Path(__file__).resolve().parents[3]/'web/frontend/student/public/models/xmut'
bpy.ops.wm.open_mainfile(filepath=str(out/"work/campus.blend"))
bpy.context.preferences.filepaths.save_version=0
scene=bpy.context.scene
scene.render.engine='CYCLES'
scene.cycles.device='GPU'
prefs=bpy.context.preferences.addons['cycles'].preferences
prefs.compute_device_type=os.getenv("XMUT_DEVICE","OPTIX")
devices=prefs.get_devices_for_type(prefs.compute_device_type)
for d in devices:
    d.use=d.type==prefs.compute_device_type
    print("Device",d.name,d.type,d.use,flush=True)
if not any(d.use for d in devices):scene.cycles.device='CPU'
scene.cycles.samples=48
scene.cycles.use_adaptive_sampling=True
scene.cycles.adaptive_threshold=.028
scene.cycles.adaptive_min_samples=6
scene.cycles.use_denoising=True
scene.cycles.denoiser='OPENIMAGEDENOISE'
scene.cycles.denoising_use_gpu=False
scene.cycles.denoising_input_passes='RGB_ALBEDO_NORMAL'
scene.cycles.max_bounces=4
scene.cycles.diffuse_bounces=2
scene.cycles.glossy_bounces=3
scene.cycles.transmission_bounces=4
scene.cycles.caustics_reflective=False
scene.cycles.caustics_refractive=False
scene.cycles.sample_clamp_indirect=3.0
scene.cycles.use_light_tree=True
scene.cycles.seed=627
scene.render.resolution_percentage=100
scene.render.resolution_x=3840
scene.render.resolution_y=2160
scene.render.film_transparent=False
scene.cycles.use_auto_tile=True
scene.cycles.tile_size=1280
scene.render.use_stamp=False
scene.render.image_settings.file_format='PNG'
scene.render.image_settings.color_mode='RGB'
scene.render.image_settings.color_depth='8'
scene.render.image_settings.compression=21
scene.render.use_persistent_data=True
scene.view_settings.view_transform='AgX'
scene.view_settings.look='AgX - Medium High Contrast'
scene.frame_start=1;scene.frame_end=5
sun=next(o for o in scene.objects if o.type=='LIGHT')
sun.name='日光 · 金色时段'
sky=bpy.data.worlds.new("集美 · 天空")
scene.world=sky;sky.use_nodes=True
t=sky.node_tree;bg=t.nodes["Background"]
bg.location=(570,90);t.nodes["World Output"].location=(854,90)
photo=node(t,"TexEnvironment",-862,340)
photo.image=bpy.data.images.load(str(assets/"sky.webp"))
photo.image.pack()
coord=node(t,"TexCoord",-1340,260)
mapping=node(t,'Mapping',-1110,313,Vector=coord.outputs["Generated"])
feed(photo.inputs[0],mapping.outputs[0])
blue=node(t,'TexSky',-850,-34)
blue.sky_type='MULTIPLE_SCATTERING'
blue.sun_disc=False
blue.air_density=1.0;blue.aerosol_density=1.1;blue.ozone_density=1.1
# Separate the high dynamic range ambient sky from the visible cloud layer.
hdr=mix(t,-492,50,blue.outputs[0],(.26,.26,.26,1),1,'MULTIPLY')
cloud=mix(t,-443,410,photo.outputs[0],(1.08,1.17,1.31,1),1,'MULTIPLY')
layer=mix(t,-135,179,cloud,hdr,.224)
feed(bg.inputs[0],layer)
sky.cycles.sampling_method='AUTOMATIC'
sky.cycles.sample_map_resolution=1024

# Mist pass gives distant buildings a continuous depth cue without an expensive world volume.
scene.view_layers[0].use_pass_mist=True
scene.view_layers[0].use_pass_z=True
sky.mist_settings.falloff='LINEAR'
tree=bpy.data.node_groups.new("山海 · 空气透视","CompositorNodeTree")
scene.compositing_node_group=tree
tree.interface.new_socket(name="Image",in_out="OUTPUT",socket_type="NodeSocketColor")
layers=tree.nodes.new("CompositorNodeRLayers");layers.scene=scene;layers.location=(-550,150)
amount=node(tree,"Math",-245,-95);amount.operation='MULTIPLY'
feed(amount.inputs[0],layers.outputs['Mist'])
geo=node(tree,'Math',-244,-280);geo.operation='LESS_THAN'
feed(geo.inputs[0],layers.outputs['Depth']);feed(geo.inputs[1],3600.)
mask=node(tree,'Math',-50,-45);mask.operation='MULTIPLY'
feed(mask.inputs[0],amount.outputs[0]);feed(mask.inputs[1],geo.outputs[0])
blend=node(tree,"Mix",180,140);blend.data_type="RGBA"
feed(blend.inputs[0],mask.outputs[0]);feed(blend.inputs[6],layers.outputs[0])
output=tree.nodes.new("NodeGroupOutput");output.location=(450,140)
feed(output.inputs[0],blend.outputs[2])
# Positions are survey X, south Z, and height in metres. Keep architectural
# verticals parallel with physical lens shift instead of pitching the camera.
shots=[
('01-西南大门',(-6.2,467,2.44),(-.4,426,2.44),27.7,.061,(-.77,-.66,.49),4.5,0xffdfb3,1.22,.03,1.24),
('02-三鉴湖',(6.3,109.0,1.46),(1,-16,1.46),24.6,.013,(.82,-.62,.43),4.2,0xffd09a,1.42,.22,-.87),
('03-图文信息中心',(11.2,1.5,1.6),(-9.7,-47,1.6),24.8,.135,(-.75,-.68,.65),4.4,0xffe8c6,1.3,.15,1.68),
('04-林荫大道',(-162.9,-73,1.5),(-155.3,-21,1.5),26,.022,(.23,.17,.96),6.25,0xffe6b1,2.25,.97,2.08),
('05-校园鸟瞰',(-154,327,180),(3,3,2),28.65,.019,(-.86,-.54,.36),6.25,0xffc081,1.38,.10,.27),
]
for index,(name,eye,aim,lens,shift,direction,energy,tone,sky_intensity,ev,rotation) in enumerate(shots,1):
    cam_data=bpy.data.cameras.new(name)
    cam=bpy.data.objects.new(name,cam_data)
    scene.collection.objects.link(cam)
    cam_data.lens=lens;cam_data.sensor_width=36;cam_data.shift_y=shift;cam_data.clip_end=4100
    cam.location=(eye[0],-eye[1],eye[2])
    cam.rotation_euler=(Vector((aim[0],-aim[1],aim[2]))-cam.location).to_track_quat('-Z','Y').to_euler()
    mark=scene.timeline_markers.new(name,frame=index);mark.camera=cam
    if index==1:scene.camera=cam
    start,depth,fade,air=[
        (62,895,.58,(.66,.73,.85,1)),(92,855,.68,(.68,.68,.66,1)),(65,975,.62,(.55,.64,.84,1)),
        (11,345,.25,(.45,.47,.43,1)),(280,1280,.414,(.76,.65,.59,1))][index-1]
    for prop,v in [('start',start),('depth',depth)]:
        setattr(sky.mist_settings,prop,v);sky.mist_settings.keyframe_insert(prop,frame=index)
    for socket,v in [(amount.inputs[1],fade),(blend.inputs[7],air)]:
        socket.default_value=v;socket.keyframe_insert("default_value",frame=index)
    sun.rotation_euler=Vector(direction).to_track_quat('Z','Y').to_euler()
    sun.data.energy=energy;sun.data.color=rgb(tone)[:3];sun.data.angle=radians(1.25)
    sun.keyframe_insert('rotation_euler',frame=index)
    for prop in ('energy','color'):sun.data.keyframe_insert(prop,frame=index)
    blue.sun_elevation=Vector(direction).angle(Vector((0,0,-1)))-pi/2
    blue.sun_rotation=Vector(direction).to_track_quat('Z','Y').to_euler().z
    for prop in ('sun_elevation','sun_rotation'):blue.keyframe_insert(prop,frame=index)
    bg.inputs[1].default_value=sky_intensity;bg.inputs[1].keyframe_insert("default_value",frame=index)
    mapping.inputs['Rotation'].default_value[2]=rotation;mapping.inputs['Rotation'].keyframe_insert('default_value',frame=index)
    scene.view_settings.exposure=ev;scene.view_settings.keyframe_insert(data_path='exposure',frame=index)
scene.frame_set(1)
scene.render.filepath="//4K/校园-"
scene['地理数据']="© OpenStreetMap contributors · ODbL 1.0 · https://www.openstreetmap.org/copyright"
scene['使用说明']="在时间轴上选择 1–5 帧，机位、光照和空气透视按场景联动。按 F12 渲染。"
scene['还原范围']="厦门理工学院集美校区 · 基于项目调查数据的近似重建。校徽、树木、远景和照明为示意。"
scene.render.use_persistent_data=False
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            area.spaces.active.region_3d.view_perspective='CAMERA'
            area.spaces.active.overlay.show_overlays=False
if os.getenv('XMUT_SAVE'):
    bpy.ops.wm.save_as_mainfile(filepath=str(out/"厦门理工学院·集美校区.blend"),compress=True)
w=int(os.getenv("XMUT_WIDTH","960"))
scene.render.resolution_x=w
scene.render.resolution_y=int(w*9/16)
scene.cycles.samples=int(os.getenv("XMUT_SPP","6"))
scene.cycles.adaptive_min_samples=min(scene.cycles.samples,6)
if w<2000:scene.cycles.max_bounces=3
if w>=3000:
    scene.cycles.use_auto_tile=True
    scene.cycles.tile_size=1280
    scene.render.use_persistent_data=False
scene.render.use_file_extension=True
dest=out/os.getenv('XMUT_DEST','预览')
dest.mkdir(exist_ok=True)
for k in os.environ.get('XMUT_SHOTS','1').split(','):
    if not k:continue
    frame=int(k);name=shots[frame-1][0]
    scene.frame_set(frame)
    assert scene.camera.name==name,(scene.camera.name,name)
    scene.render.filepath=str(dest/(name+'.png'))
    print("SHOT",frame,name,scene.render.resolution_x,"px",scene.cycles.samples,"samples",flush=True)
    bpy.ops.render.render(write_still=True)
    print("FINISHED",name,flush=True)
