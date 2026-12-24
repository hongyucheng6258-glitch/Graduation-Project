import * as T from 'three'

export function routeVisual(parent, art) {
  const shape=new T.Shape()
  shape.moveTo(-.085,-.34);shape.lineTo(.085,-.34);shape.lineTo(.085,.06);shape.lineTo(.28,.06)
  shape.lineTo(0,.40);shape.lineTo(-.28,.06);shape.lineTo(-.085,.06);shape.lineTo(-.085,-.34)
  const markers=art.keep(new T.InstancedMesh(
    art.keep(new T.ShapeGeometry(shape)),
    art.mat(0x2c9393,{transparent:true,opacity:.91,depthWrite:false,toneMapped:false},true),180
  ))
  markers.count=0
  markers.visible=false
  markers.frustumCulled=false
  parent.add(markers)
  const dummy=new T.Object3D()
  function show(points){
    let index=0
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i]
      const dx=b.x-a.x,dz=b.z-a.z,dist=Math.hypot(dx,dz)
      if(dist<.5)continue
      const yaw=Math.atan2(-dx,-dz)
      for(let t=.65;t<dist-.15&&index<180;t+=1.35){
        dummy.position.set(a.x+dx*t/dist,.107,a.z+dz*t/dist)
        dummy.rotation.set(-Math.PI/2,0,yaw,'XYZ')
        dummy.updateMatrix()
        markers.setMatrixAt(index++,dummy.matrix)
      }
    }
    markers.count=index
    markers.instanceMatrix.needsUpdate=true
    markers.visible=index>0
  }
  return {show,hide(){markers.visible=false;markers.count=0}}
}
