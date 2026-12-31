"""Meter-scale Cycles materials. Coordinates are in world space, not baked into UVs."""
import bpy
from math import pi

def rgb(c):
    return tuple(((c>>i&255)/255)**2.2 for i in (16,8,0))+(1.,)
def feed(socket,value):
    if isinstance(value,bpy.types.NodeSocket):
        socket.id_data.links.new(value,socket)
    else:
        socket.default_value=value
def node(t,kind,x,y,**values):
    n=t.nodes.new("ShaderNode"+kind)
    n.location=(x,y)
    for k,v in values.items():feed(n.inputs[k],v)
    return n
def mix(t,x,y,a,b,f,mode="MIX"):
    n=node(t,"MixRGB",x,y)
    n.blend_type=mode
    for j,v in enumerate([f,a,b]):feed(n.inputs[j],v)
    return n.outputs[0]
def calc(t,x,y,kind,a,b):
    n=node(t,"Math",x,y)
    n.operation=kind
    feed(n.inputs[0],a);feed(n.inputs[1],b)
    return n.outputs[0]
def scale(t,x,y,v,f):
    m=node(t,"VectorMath",x,y)
    m.operation='MULTIPLY'
    feed(m.inputs[0],v);feed(m.inputs[1],f)
    return m.outputs[0]
def noise(t,x,y,uv,freq,detail=3,rough=.57):
    n=node(t,"TexNoise",x,y,Vector=uv,Scale=freq,Detail=detail,Roughness=rough)
    return n.outputs[0]
def ramp(t,x,y,fac,a,b,lo=.2,hi=.8):
    n=node(t,"ValToRGB",x,y,Fac=fac)
    for e,p,c in zip(n.color_ramp.elements,(lo,hi),(a,b)):
        e.position=p
        e.color=rgb(c) if isinstance(c,int) else (c,c,c,1)
    return n.outputs[0]
def mat(name,base,rough=.55,metal=0.):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    t=m.node_tree
    s=t.nodes.get('Principled BSDF')
    s.location=(620,160)
    t.nodes.get("Material Output").location=(930,160)
    if base is not None:
        m.diffuse_color=rgb(base)
        feed(s.inputs["Base Color"],rgb(base))
    feed(s.inputs["Metallic"],metal)
    feed(s.inputs["Roughness"],rough)
    return m,t,s
def tint(t,x=-700,y=530):
    n=node(t,"VertexColor",x,y)
    n.layer_name="Tint"
    return n.outputs[0]
def bump(t,s,height,amount,strength=.38,base=None,x=385,y=-95):
    n=node(t,"Bump",x,y,Height=height,Distance=amount,Strength=strength)
    if base is not None:feed(n.inputs["Normal"],base)
    feed(s.inputs["Normal"],n.outputs[0])
    return n.outputs[0]
def stone(gate=False):
    m,t,s=mat("门楼 · 米黄花岗岩" if gate else "建筑 · 洞石与混凝土",None)
    pos=node(t,"NewGeometry",-1530,25).outputs["Position"]
    streak=noise(t,-1090,-50,scale(t,-1310,-50,pos,(3.1,3.1,.24)),1.08,5)
    grain=noise(t,-1100,-430,pos,79,2)
    patch=noise(t,-1110,260,pos,.56,4)
    grey=mix(t,-535,270,ramp(t,-828,260,patch,.63,1.02,.22,.77),ramp(t,-828,-44,streak,.62,1.16,.25,.72),.45)
    granular=ramp(t,-824,-411,grain,.32,1.2,.27,.65)
    color=mix(t,-208,315,tint(t,-474,550),grey,1,"MULTIPLY")
    col=mix(t,18,300,color,granular,.39 if gate else .25,"MULTIPLY")
    z=node(t,'SeparateXYZ',-820,-715,Vector=pos).outputs['Z']
    grime=ramp(t,-487,-654,z,.59,1.,.01,.48)
    feed(s.inputs["Base Color"],mix(t,295,370,col,grime,1,'MULTIPLY'))
    feed(s.inputs["Roughness"],ramp(t,-250,-50,streak,.4,.76))
    bevel=None
    if gate:
        bevel=node(t,"Bevel",70,-370,Radius=.018)
        bevel.samples=4
        bevel=bevel.outputs[0]
    bump(t,s,grain,.0027,.35,bevel)
    return m

def paving():
    m,t,s=mat("石板 · 错缝铺装",0xbdb5a5,.56)
    uv=node(t,"NewGeometry",-1450,80).outputs['Position']
    n=node(t,'TexBrick',-984,590,Vector=uv,Scale=1)
    n.offset=.5;n.offset_frequency=2
    for k,v in {"Color1":rgb(0xd5cebb),"Color2":rgb(0xaaa99f),"Mortar":rgb(0x65635e),"Brick Width":1.06,"Row Height":.54,"Mortar Size":.0035,"Mortar Smooth":.7,"Bias":.05}.items():feed(n.inputs[k],v)
    patina=noise(t,-995,61,uv,.49,6)
    grit=noise(t,-993,-332,uv,81,2)
    macro=ramp(t,-708,70,patina,.52,1.,.19,.69)
    flecks=ramp(t,-713,-280,grit,.45,1.21,.29,.73)
    c=mix(t,-338,410,n.outputs[0],macro,.84,"MULTIPLY")
    feed(s.inputs['Base Color'],mix(t,24,368,c,flecks,.45,"MULTIPLY"))
    feed(s.inputs["Roughness"],ramp(t,-350,-47,patina,.32,.68,.25,.73))
    fine=bump(t,s,grit,.003,.42,x=-105,y=-420)
    bump(t,s,calc(t,12,80,'SUBTRACT',1.,n.outputs[1]),.007,.67,fine)
    return m
def rough(name,base,light,freq=1,distance=.012,roughness=.8):
    m,t,s=mat(name,base,roughness)
    p=node(t,'NewGeometry',-1280,0).outputs['Position']
    a=noise(t,-995,198,p,freq,5)
    b=noise(t,-995,-249,p,62,2)
    diffuse=ramp(t,-708,210,a,base,light,.22,.79)
    spot=ramp(t,-710,-130,b,.41,1.15,.26,.72)
    c=mix(t,-255,174,diffuse,spot,.58,"MULTIPLY")
    feed(s.inputs['Base Color'],c)
    bump(t,s,b,distance,.45)
    return m
def glazing():
    m,t,s=mat('幕墙 · 灰青镀膜玻璃',0x496477,.118,.28)
    p=node(t,'NewGeometry',-990,0).outputs["Position"]
    plate=noise(t,-686,2,p,.38,2)
    dirt=noise(t,-681,-368,p,11,3)
    feed(s.inputs['Base Color'],mix(t,-145,283,tint(t),rgb(0x233a45),.48))
    feed(s.inputs['IOR'],1.51)
    feed(s.inputs['Coat Weight'],.52)
    feed(s.inputs['Coat Roughness'],.072)
    feed(s.inputs['Transmission Weight'],.22)
    feed(s.inputs['Roughness'],ramp(t,-361,-328,dirt,.056,.164))
    bump(t,s,plate,.016,.32)
    return m
def water():
    m,t,s=mat('三鉴湖 · 薄波 / 水下漫射',0x165242,.049)
    feed(s.inputs['Transmission Weight'],.72)
    feed(s.inputs['IOR'],1.333)
    v=node(t,'NewGeometry',-1210,33).outputs['Position']
    p=scale(t,-1000,40,v,(1.3,3.8,1.))
    l=noise(t,-750,196,p,.62,3,.52)
    f=noise(t,-694,-300,p,5.85,2,.5)
    feed(s.inputs['Base Color'],ramp(t,-490,335,l,0x125949,0x4f8e7b))
    n=bump(t,s,l,.046,.39,x=-120,y=20)
    bump(t,s,f,.004,.31,n)
    return m
def leaves(name='榕荫 · 透光枝叶'):
    m,t,s=mat(name,0x536832,.55)
    col=tint(t)
    obj=node(t,'ObjectInfo',-830,15)
    r=ramp(t,-530,20,obj.outputs["Random"],0x8fae99,0xffefd0,.01,.98)
    base=mix(t,-161,340,col,r,.49,'MULTIPLY')
    feed(s.inputs["Emission Color"],base);feed(s.inputs["Emission Strength"],.032)
    feed(s.inputs["Base Color"],base)
    feed(s.inputs['Specular IOR Level'],.25)
    scat=node(t,"BsdfTranslucent",584,-496,Color=base)
    duo=node(t,'MixShader',956,91)
    feed(duo.inputs[0],.23)
    feed(duo.inputs[1],s.outputs[0]);feed(duo.inputs[2],scat.outputs[0])
    t.nodes['Material Output'].location=(1190,110)
    feed(t.nodes['Material Output'].inputs["Surface"],duo.outputs[0])
    return m
def palette():
    allm=dict(wall=stone(),gate=stone(True),paving=paving(),glass=glazing(),leaf=leaves(),
        water=water(),grass=rough('草坪 · 深浅斑驳',0x304623,0x93a555,.39),
        road=rough('道路 · 沥青颗粒',0x363534,0x696b6d,.75,.014),
        far=rough('远山 · 常绿林',0x243c36,0x5f7456,.063,.015),
        bark=rough('香樟 · 树皮',0x514031,0x998775,3.7,.014),
        gold=mat('校名 · 拉丝钛金',0xf6b347,.245,.80)[0],bronze=mat('英文 · 黄铜',0x925422,.32,.69)[0],
        red=mat('朱红烤漆',0xb92b21,.35,.18)[0],ivory=mat('象牙白烤漆',0xfff4e2,.35,.29)[0],
        ink=mat('铭文 · 深色金属',0x29383a,.37,.55)[0],
        trim=mat('压边 · 深灰花岗岩',0x65625b,.55)[0],bed=rough('湖底 · 沉积',0x143328,0x4a7255,1.2),
        curb=rough('路缘 · 浅色磨石',0x77736c,0xb3aea1,4,.003))
    return allm
