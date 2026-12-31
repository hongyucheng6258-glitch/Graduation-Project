"""Street edges, leaf litter, tactile paint and athletics markings for the stills."""
from botany import Shape,link
from materials import rough
from mathutils import Vector
from math import cos,sin,pi
import random
def landscape(plan,ma,group,trees):
    paint,curb,path,litter=Shape(),Shape(),Shape(),Shape()
    r=random.Random(504)
    for kind,rows in plan['ribbons']:
        if kind not in ('main','shade'):continue
        for i,(first,last) in enumerate(zip(rows,rows[1:])):
            def at(row,d,lift=0):
                l,q=[Vector((x,-z,h)) for x,h,z in row]
                return (l+q)*.5+(q-l).normalized()*d+Vector((0,0,lift))
            edge=(Vector(first[0])-Vector(first[1])).length/2
            def band(model,left,right,lo,hi):
                model.add([at(first,left,lo),at(first,right,hi),at(last,right,hi),at(last,left,lo)],0xffffff)
            for sign in [-1,1]:
                e=sign*edge
                band(paint,e-sign*.385,e-sign*.285,.007,.007)
                band(curb,e,e,-.05,.132)
                band(curb,e,e+.18*sign,.132,.132)
                band(path,e+.18*sign,e+3.31*sign,.117,.117)
                band(curb,e+3.31*sign,e+3.31*sign,-.07,.117)
                if kind=='shade' and -185<first[0][0]<-123 and -85<first[0][2]<2:
                    for k in range(34):
                        d=e-sign*edge*(r.random()**3)
                        loc=at(first,d,.010).lerp(at(last,d,.010),r.random())
                        a=r.random()*6.28
                        direction=Vector((cos(a),sin(a),0))
                        side=Vector((-sin(a),cos(a),0))
                        size=r.uniform(.047,.124)
                        color=r.choice([0x8d4e20,0x6c461c,0xc9a63d,0x9f7428,0x65792b])
                        litter.add([loc+size*(u*direction+v*side+Vector((0,0,h))) for u,v,h in
                            [(0,0,0),(.37,.23,.015),(.72,.18,.02),(1,0,.08),(.72,-.18,.012),(.37,-.23,.01)]],color)
            if kind=='main' and i%2:band(paint,-.062,.062,.01,.01)
    for field in plan['survey']['fields']:
        if field["kind"]!="track":continue
        outline=[Vector((x,-z,.052)) for x,z in field['outline']]
        centre=sum(outline,Vector())/len(outline)
        for j in range(8):
            for a,b in zip(outline,outline[1:]+outline[:1]):
                d=.016+j*.0185
                paint.add([a.lerp(centre,d),a.lerp(centre,d+.0016),b.lerp(centre,d+.0016),b.lerp(centre,d)],0xffffff)
    link(group,paint.mesh("道路与操场 · 反光标线",rough("旧划线",0x867d62,0xeedfb7,24,.001)),(0,0,0))
    link(group,curb.mesh("主路 · 路缘",ma['curb']),(0,0,0))
    link(group,path.mesh("主路 · 侧道",rough("陶土砖",0x714437,0xc08467,11,.003)),(0,0,0))
    link(trees,litter.mesh("风落香樟叶",ma["leaf"]),(0,0,0))
    # Set a little bedding at the foot of the trees along the selected stretch.
    tuft=Shape()
    for j in range(175):
        a=r.random()*6.28
        rad=.411*r.random()
        tuft.blade(Vector((rad*cos(a),rad*sin(a),0)),a,r.uniform(.08,.33),.019,r.uniform(.125,.413),r.choice([0x45621d,0x2c4a15,0x84922b,0x456335]))
    leaves=tuft.mesh("沿阶草",ma["leaf"])
    for t in plan["trees"]:
        if -181<t['x']<-135 and -83<t['z']<6:
            for j in range(17):
                a=j*2.4
                radius=r.uniform(.75,1.36)
                link(trees,leaves,(t['x']+cos(a)*radius,-t['z']+sin(a)*radius,.193),a,(1,1,r.uniform(.58,1.28)))
