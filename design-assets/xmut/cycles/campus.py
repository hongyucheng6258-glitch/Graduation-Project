"""Adapt the original meshes to offline materials and add real raised lettering."""
import os, math, bpy, random
from mathutils import Vector, Matrix
from math import pi,sin,cos
from pathlib import Path
from botany import link,Shape,garden
from materials import palette

def build(out,plan,scene):
    ma=palette()
    assigned=set()
    for obj in list(scene.objects):
        if obj.type!="MESH" or obj.data.name in assigned:continue
        mesh=obj.data
        assigned.add(mesh.name)
        key=mesh.name.split('_')[1] if mesh.name.startswith("SM_") else ""
        kind="glass" if "_glass" in mesh.name else "wall"
        if "_frond" in mesh.name:kind="leaf"
        if key=="Gate" and kind=='wall' and 'LOD0' in mesh.name:kind="gate"
        if key in ('Banyan','Palm') and kind!='leaf':kind="bark"
        kind=dict(Ground='grass',Lake='water',Ridges='far').get(key,kind)
        if not key:continue
        mesh.materials.clear()
        mesh.materials.append(ma[kind])
        if key in ('Roads','Promenade'):
            mesh.materials.append(ma["road"]);mesh.materials.append(ma["paving"])
            colors=mesh.color_attributes["Tint"].data
            for poly in mesh.polygons:
                c=colors[poly.vertices[0]].color
                if key=='Roads':poly.material_index=1 if c[0]<.24 and abs(c[0]-c[1])<.035 else 2
                elif abs(poly.normal.z)>.98 and c[0]>.52 and poly.center.z<.25:poly.material_index=2
        if key=="Promenade":
            # Keep the inlaid concentric bands flush with the courtyard, without a floating shadow.
            for v in mesh.vertices:
                if abs(v.co.z-.101)<.00001:v.co.z=.060
        if key in ("Palm","Banyan","Urn","Motto") and kind!="leaf":
            for poly in mesh.polygons:poly.use_smooth=True
    def group(name):
        g=bpy.data.collections.new(name);scene.collection.children.link(g);return g
    signs=group('05 · 校名、铭牌与标识')
    more=group("06 · 广场铺装和湖岸")
    trees=group("07 · 香樟、花卉与湿地")
    cjk=bpy.data.fonts.load(os.environ.get("XMUT_CJK","C:/Windows/Fonts/simkai.ttf"))
    latin=bpy.data.fonts.load(os.environ.get("XMUT_LATIN","C:/Windows/Fonts/timesbd.ttf"))
    f=out/"work/lettering.ttf"
    brush=bpy.data.fonts.load(str(f)) if f.exists() else cjk
    def lettering(name,font,loc,w,h,angle,mat,depth,gap=1.0):
        geo=bpy.data.curves.new(name,"FONT")
        geo.font=font;geo.body=name
        geo.align_x='CENTER';geo.align_y='CENTER'
        geo.size=1;geo.extrude=.028;geo.bevel_depth=.0038;geo.bevel_resolution=2
        geo.resolution_u=7;geo.space_character=gap
        geo.materials.append(ma[mat])
        o=link(signs,geo,loc,angle);o.rotation_euler.x=pi/2
        o['width']=w;o['height']=h;o['depth']=depth
    letters={'light':'ivory','red':'red','brass':'gold','ink':'ink','seal':'gold','gold':'gold','initials':'red'}
    for key,x,z,a,s,h in plan["plants"]:
        for kit,text,dx,dy,dz,w,hh,rz,style in plan["signs"]:
            if kit!=key:continue
            angle=a+rz
            pos=Vector((x+dx*cos(a)+dz*sin(a),-z+dx*sin(a)-dz*cos(a),dy))
            if style=="gold":
                lettering(text,brush,pos+Vector((0,0,.21)),13.65,1.42,angle,'gold',.154,1.51)
                lettering("XIAMEN UNIVERSITY OF TECHNOLOGY",latin,pos-Vector((0,0,.757)),12.92,.275,angle,'bronze',.082,1.55)
            elif style=="seal":
                normal=Vector((sin(angle),-cos(angle),0))
                for radius,mat,shift in [(.99,"bronze",.037),(.913,"ivory",.083),(.746,"bronze",.109),(.685,"ivory",.128)]:
                    ring=Shape()
                    ring.add([Vector((radius*cos(i*pi/48),0,radius*sin(i*pi/48))) for i in range(96)],0xffffff)
                    link(signs,ring.mesh("校徽 · 示意",ma[mat]),pos+normal*shift,angle)
                lettering('厦门\n理工',brush,pos+normal*.155,1,.887,angle,"bronze",.044)
            elif kit in ('Motto','Gate','Office','Library','Pavilion','Tower','Museum','Atrium','Stop') or (hh>.48 and key!='Wayfinding'):
                font=latin if text.isascii() else brush if kit in ('Motto','Gate','Library','Pavilion') and all(c in '厦门理工学院明精与时偕行图书馆蜂巢亭 ' for c in text) else cjk
                lettering(text,font,pos,w*.957,hh*.786,angle,letters.get(style,"red"),.044,1.15)
    bpy.context.view_layer.update()
    deps=bpy.context.evaluated_depsgraph_get()
    for o in list(signs.objects):
        if o.type!='FONT':continue
        mesh=bpy.data.meshes.new_from_object(o.evaluated_get(deps))
        bounds=[Vector(p) for p in o.bound_box]
        centre=sum(bounds,Vector())/8
        dims=[max(v[i] for v in bounds)-min(v[i] for v in bounds) for i in range(3)]
        if min(dims)<1e-5:raise ValueError(o.name)
        size=Matrix.Diagonal(Vector((o['width']/dims[0],o['height']/dims[1],o['depth']/dims[2],1)))
        mesh.transform(size@Matrix.Translation(-centre))
        mesh.name=o.name+" · 浮雕"
        new=link(signs,mesh,o.location);new.rotation_euler=o.rotation_euler
        bpy.data.objects.remove(o,do_unlink=True)
    # The immersed bed is below the water surface. Continuous survey ground under the
    # lake receives muted light through the rough dielectric.
    lake=next(o for o in scene.objects if o.name.startswith("SM_Lake_"))
    bed=lake.data.copy();bed.name='湖床';bed.materials.clear();bed.materials.append(ma["bed"])
    link(more,bed,(0,0,-.077))
    bands=Shape()
    def strip(x,y,w,d,z,a=0):
        bands.add([Vector((x+i*w*cos(a)/2-j*d*sin(a)/2,y+i*w*sin(a)/2+j*d*cos(a)/2,z)) for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]],0x77736e)
    for x in (-31.75,-21.18,-10.59,0,10.59,21.18,31.75):
        strip(x,-448,.22,66,.0467)
    for z in range(414,484,11):strip(0,-z,78,.19,.0464)
    link(more,bands.mesh("门前广场 · 嵌缝",ma['trim']),(0,0,0))
    print("Planting",flush=True)
    from streets import landscape
    landscape(plan,ma,more,trees)
    garden(plan,ma,trees)
    print("Campus assembled",len(scene.objects),flush=True)
    return ma
