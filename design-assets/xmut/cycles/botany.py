"""Create linked branch, leaf, reed and bedding prototypes at surveyed tree positions."""
import bpy, math, random
from math import pi, cos, sin, tau
from mathutils import Vector
from materials import rgb

r=random.Random(1149)
u=r.uniform
def vec(a,r,z):
    return Vector((cos(a)*r,sin(a)*r,z))

class Shape:
    def __init__(self):
        self.vertices=[];self.faces=[];self.colors=[]
    def add(self,ps,color):
        i=len(self.vertices)
        self.vertices.extend(ps)
        self.faces.append(tuple(range(i,i+len(ps))))
        self.colors.extend(rgb(color)*len(ps))
    def mesh(self,name,m):
        geo=bpy.data.meshes.new(name)
        geo.from_pydata(self.vertices,[],self.faces)
        if self.colors:
            layer=geo.color_attributes.new("Tint","FLOAT_COLOR","POINT")
            layer.data.foreach_set("color",self.colors)
        geo.materials.append(m)
        geo.update()
        return geo
    def twig(self,p,q,w1,w2,n=6):
        rot=(q-p).to_track_quat('Z','Y')
        for k in range(n):
            a,b=[rot @ vec(i*tau/n,1,0) for i in (k,k+1)]
            self.add([p+w1*a,p+w1*b,q+w2*b,q+w2*a],0x664732)
    def blade(self,p,a,l,w,d,c):
        b=p+vec(a,l,d)
        m=(p+b)*.5
        side=vec(a+pi/2,w,u(-w,w)*.7)
        self.add([p,m-side,b,m+side],c)
    def tuft(self,center,sz,count,colors,size=.18):
        for i in range(count):
            a=u(0,tau);h=u(-1,1)
            p=center+vec(a,math.sqrt(1-h*h),h*.84)*sz*r.random()**.35
            g=u(.64,1.32)*size
            self.blade(p,a+u(-1.4,1.4),g,g*u(.23,.49),g*u(-.89,.97),r.choice(colors))
def link(group,mesh,loc,ang=0,scale=(1,1,1)):
    ob=bpy.data.objects.new(mesh.name,mesh)
    ob.location=loc;ob.rotation_euler.z=ang;ob.scale=scale
    group.objects.link(ob)
    return ob

def oak(j,ma,close):
    b,f=Shape(),Shape()
    greens=[[0x587324,0x3b5c20,0x476525,0x668625,0x8b992f],[0x3d661d,0x3c5c22,0x728c30,0x5d7622],[0x39542a,0x536e2c,0x24452b,0x628335]][j%3]
    p=Vector((0,0,-.16))
    crotch=vec(u(0,tau),.22,u(2.65,3.87))
    for i in range(5):
        a=i*tau/5
        b.twig(vec(a,.47,-.12),p.lerp(crotch,.27),.165,.10)
    b.twig(p,crotch,.264,.198,12)
    for i in range(12):
        az=i*2.4+u(-.2,.2)
        one=p.lerp(crotch,.73+.25*i/12)
        end=crotch+vec(az,(3.6-i*.18)*u(.88,1.19),u(1.65,3)+i*.286)
        mid=one.lerp(end,.47)+vec(az+.78,.46,u(-.28,.64))
        b.twig(one,mid,.139,.097); b.twig(mid,end,.094,.052)
        for k in range(6):
            ang=az+k*2.4
            tip=end+vec(ang,u(.44,1.52),u(-.54,1.31))
            base=mid.lerp(end,u(.51,.995))
            b.twig(base,tip,.045,.018,5)
            for q in range(5):
                cen=tip+vec(ang+q*2.4,u(.14,.85),u(-.65,.73))
                if close:b.twig(tip,cen,.017,.005,3)
                f.tuft(cen,u(.49,.99),42 if close else 13,greens,.212 if close else .395)
    trunk=b.mesh("香樟 · 枝干 %02d"%j,ma['bark'])
    import bmesh
    bm=bmesh.new();bm.from_mesh(trunk)
    bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=.00012)
    for face in bm.faces:face.smooth=True
    bm.to_mesh(trunk);bm.free()
    return (trunk,f.mesh("香樟 · 叶冠 %02d"%j,ma['leaf']))

def garden(plan,ma,grp):
    trees=[oak(j,ma,j<3) for j in range(5)]
    for t in plan['trees']:
        x,y,z=t['x'],t['z'],t['y']
        # Keep dense foliage near the cameras and lighter instances across the hills.
        close=abs(x)<82 and (y>310 or -70<y<170) or (-202<x<-108 and -140<y<145)
        proto=r.choice(trees[:3] if close else trees[3:])
        s=t['scale']
        avenue=-184<x<-132 and -130<y<22
        w=s*(u(.77,1.02) if avenue else 1.23 if t['banyan'] else u(.86,1.11))
        size=w,w*u(.85,1.03),s*u(.87,1.1)
        for mesh in proto:link(grp,mesh,(x,-y,z-.037),t['a'],size)
    # Framing canopy behind the gate shot. Place just outside the camera frustum.
    for x,z,index,angle in [(-15.1,463.4,0,1.1),(-17.6,471.4,1,.2),(5.35,465,2,2.)]:
        for mesh in trees[index]:link(grp,mesh,(x,-z,.046),angle,(1.19,1.1,1.04))
    shrubs=[]
    for j in range(4):
        bush=Shape()
        for k in range(14):
            a=k*2.4
            bush.tuft(vec(a,u(.05,.34),u(-.25,.26)),u(.23,.34),66,[0x537024,0x365723,0x667825,0x8b9f35],.137)
        shrubs.append(bush.mesh("灌丛 %d"%j,ma['leaf']))
    for x,h,z,w,H,d,a in plan['bushes']:
        link(grp,r.choice(shrubs),(x,-z,h),a,(w,d,H))
    beds=[]
    for j in range(4):
        f=Shape()
        cols=[0xc61e31,0xf84954,0xd61821,0xf14028,0xa81126] if j!=3 else [0xeb6890,0xf9a0ae,0xce294e,0xc81c36]
        f.tuft(Vector((0,0,.085)),.36,440,[0x1f4520,0x2f5921,0x70811d],.135)
        for i in range(81):
            a=i*2.4;rr=.46*r.random()**.5
            pt=vec(a,rr,.24+.20*(1-rr/.46)+u(-.075,.063))
            for k in range(6):
                f.blade(pt,a+k*1.047,.064,.032,u(.024,.069),r.choice(cols))
        beds.append(f.mesh("花钵 · 簕杜鹃 %d"%j,ma['leaf']))
    for key,x,z,a,s,h in plan['plants']:
        if key=="Urn":
            k=u(.88,1.12)
            link(grp,r.choice(beds),(x,-z,h+1.0),a+u(0,tau),(k,k,u(.7,1.16)))
    for x,h,z,w,H,d,a,col in plan['fittings']:
        if col!=0x678637:continue
        for k in range(12):
            v=(k%4-1.5)*.536
            t=(k//4-1)*.527
            pos=x+cos(a)*v-sin(a)*t,-z+sin(a)*v+cos(a)*t,h+.168
            link(grp,r.choice(shrubs),(pos[0],pos[1],h+.14),u(0,tau),(.79,.77,.71))
            link(grp,r.choice(beds),(pos[0],pos[1],h+.407),u(0,tau),(.78,.8,.58))
    for f in plan["flowers"]:
        k=f['height']
        link(grp,r.choice(beds),(f['x'],-f['z'],f['y']+.23*k),f['a'],(.79*k,.82*k,1.17*k))
    reed=Shape()
    for i in range(70):
        a=i*2.4
        reed.blade(vec(a,u(.01,.28),-.04),a,u(.055,.36),.026,u(.42,1.07),r.choice([0x718335,0x505b23,0x80972c,0xbbab48]))
    reeds=reed.mesh("三鉴湖 · 菖蒲",ma["leaf"])
    for x,h,z,w,H,d,a,_ in plan['reeds']:
        link(grp,reeds,(x,-z,h-.03),a,(w,d,H))
