import * as T from 'three'
import { buildings, placeFor, offset, approach, distance } from './campus-layout.js'
import { buildLibraryFront } from './campus-library.js'
import { districtShell, buildDistrictFront } from './campus-districts.js'
import { createLakeWater, createTrackTexture, reedGeometry } from './campus-landscape.js'

const TAU = Math.PI * 2
const metal = 0x28353b,
  cream = 0xefe7d7,
  stone = 0xb5aca0
export function buildWorld(parent, art, ground) {
  const { random, tiled, mat, mesh, maps, label, paint, keep } = art
  const { box, cylinder, beam, put, flush, transform } = art.batch(parent)
  const detailGroup=new T.Group()
  parent.add(detailGroup)
  const detail=art.batch(detailGroup)
  const districtDetails=[]
  let detailDistance=55,detailEnabled=true
  const wood = tiled('wood'),
    bark = tiled('bark')
  const targets = []
  const flat = new T.Quaternion().setFromEuler(new T.Euler(-Math.PI / 2, 0, 0))
  function floor(x, z, w, d, y = 0.025, m = tiled('stone', w / 5, d / 5)) {
    put('plane', () => new T.PlaneGeometry(), m, x, y, z, w, d, 1, flat, false)
  }
  function road(a, b, width, tactile=true) {
    const length = distance(a, b)
    transform.rotation.y = Math.atan2(b.x - a.x, b.z - a.z)
    transform.position.set((a.x + b.x) / 2, 0, (a.z + b.z) / 2)
    floor(0, 0, width, length, 0.023)
    for (const s of [-1, 1]) box(stone, (s * width) / 2, 0.01, 0, 0.18, 0.07, length, 0, false)
    if(length>18&&tactile){
      detail.transform.position.copy(transform.position)
      detail.transform.rotation.copy(transform.rotation)
      for(let z=-length/2+Math.min(20,length*.55);z<length/2-2;z+=.67){
        detail.box(0xbda66f,width/2-.88,.059,z,.40,.018,.60,0,false)
        for(let n=0;n<3;n++)detail.box(0xcbbc87,width/2-.988+n*.109,.073,z,.027,.014,.49,0,false)
      }
      detail.transform.position.set(0,0,0)
      detail.transform.rotation.set(0,0,0)
    }
    transform.rotation.y = 0
    transform.position.set(0, 0, 0)
  }
  const origin = { x: 0, z: 0 }
  floor(0, 0, 900, 900, -0.025, tiled('grass', 150, 150))
  for (const p of buildings) road(origin, offset(p, 0, 7), p.id === 'study' ? 12 : 9)
  road({ x: -11, z: -15 }, { x: -52, z: -48 }, 6, false)
  road({ x: 0, z: 32 }, { x: 32, z: 39 }, 6)
  road({ x: 0, z: 0 }, { x: 0, z: 76 }, 12)
  const plaza = new T.CircleGeometry(21, 112)
  mesh(parent, plaza, tiled('stone', 8.4, 8.4), 0, 0.055, 0).rotation.x = -Math.PI / 2
  function ring(x, z, y, inside, outside, m) {
    mesh(parent, new T.RingGeometry(inside, outside, 144), m, x, y, z).rotation.x = -Math.PI / 2
  }
  for (const r of [5.5, 6, 13, 13.36, 20.45]) ring(0, 0, 0.066, r, r + 0.15, 0x928c83)
  cylinder(0x625746, 0, 0.24, 0, 4.12, 0.42, 96)
  cylinder(tiled('grass', 3, 3), 0, 0.475, 0, 3.76, 0.055, 96)
  for (let i = 0; i < 176; i++) {
    const a = (i * TAU) / 176
    box(wood, Math.sin(a) * 4.06, 0.49, Math.cos(a) * 4.06, 0.135, 0.14, 0.74, a)
    box(wood, Math.sin(a) * 4.36, 0.294, Math.cos(a) * 4.36, 0.145, 0.38, 0.1, a)
  }

  function building(p) {
    const w = p.width,
      library = p.id === 'library'
    const h = p.floors * 3.6 + 1.9,
      facade = library ? cream : districtShell(art,p.id)
    transform.position.set(p.x, 0, p.z)
    transform.rotation.y = p.angle
    box(facade, 0, h / 2, -.8, w, h, 13.2)
    if(library){
      detail.transform.position.copy(transform.position)
      detail.transform.rotation.copy(transform.rotation)
      buildLibraryFront(art,box,p,facade,wood,detail.box)
      detail.transform.position.set(0,0,0)
      detail.transform.rotation.set(0,0,0)
    } else {
      const facadeGroup=new T.Group(), nearGroup=new T.Group()
      facadeGroup.position.set(p.x,0,p.z)
      facadeGroup.rotation.y=p.angle
      parent.add(facadeGroup)
      facadeGroup.add(nearGroup)
      const facadeBatch=art.batch(facadeGroup), detailBatch=art.batch(nearGroup)
      buildDistrictFront(art,p,facade,facadeBatch,detailBatch)
      facadeBatch.flush()
      detailBatch.flush()
      districtDetails.push({p,group:nearGroup})
    }
    box(0x979690, 0, h + 0.12, 0, w + 0.5, 0.28, 15.5)
    box(facade, 0, h + 0.75, -2, w * 0.46, 1.35, 6)
    for (let i = 0; i < 4; i++) box(0x8f9390, w * 0.25 + i * 1.4, h + 0.48, 3, 1.1, 0.7, 1.3)
    const glass = tiled('glass', 3, 1)
    for (let row = 0; row < p.floors; row++) {
      const y = row === 0 ? 2.7 : 3.55 + row * 3.6
      const height = row === 0 ? 4.7 : library ? 3.55 : 2.45
      for (const side of [-1, 1]) {
        if(library){
          if(side===-1) box(glass, 0, y, side * 7.52, w - 1.4, height, 0.12, 0, false)
          box(tiled('glass', 2, 1), side * (w / 2 + 0.06), y, 0, 0.16, height * 0.88, 12, 0, false)
          box(facade, 0, y - height / 2 - 0.09, side * 7.66, w, 0.18, 0.42)
        }
      }
    }
    if (library) {
      for (const s of [-1, 1]) box(facade, s * (w / 2 - 0.4), h / 2, 7.75, 0.86, h, 0.65)
      box(facade, 0, h - 0.48, 7.88, w, 1, 0.84)
      box(facade, 0, 5.24, 7.98, w, 0.52, 1.16)
      for (let x = -19.5; x < 20; x += 0.86) {
        if (Math.abs(x) < 2.6) continue
        const bottom = 9.6 + 0.45 * Math.cos(x * 0.34)
        box(wood, x, (bottom + 5.53) / 2, 8.08, 0.19, bottom - 5.53, 0.66)
        box(wood, x, (bottom + h - 0.94) / 2, 8.45, 0.19, h - 0.94 - bottom, 0.68)
        box(0xc98a54, x, bottom, 8.24, 0.19, 0.25, 1.08)
      }
    }
    for (let i = 0; i < 7; i++)
      box(
        tiled('stone', 3, 1),
        0,
        0.075 + i * 0.14,
        9.82 - i * 0.26,
        17 - i * 0.12,
        0.15 + i * 0.28,
        3.92 - i * 0.51,
      )
    if(library){
      for (let x = -6; x <= 6; x += 3) box(metal, x, 3.01, 7.86, 0.23, 4, 0.43)
      for (const x of [-1.65, -0.15, 0.15, 1.65]) box(0xf2dbad, x, 2.21, 7.83, 0.06, 0.7, 0.1)
      box(metal,0,4.93,9.42,12.2,.63,.28)
      box(label(p.name.split('').join(' ')),0,4.93,9.58,5.5,.58,.025,0,false)
    }
    const pick = mesh(parent, new T.BoxGeometry(w, h, 15.8), mat(0, { visible: false }), p.x, h / 2, p.z)
    pick.rotation.y = p.angle
    pick.userData.place = p
    targets.push(pick)
    transform.position.set(0, 0, 0)
    transform.rotation.y = 0
  }
  buildings.forEach(building)
  // Entrance wall, lanterns and pedestrian furniture.
  for (const s of [-1, 1]) {
    box(cream, s * 12, 1.25, 62, 12, 2.5, 1.1)
    box(metal, s * 6.5, 2, 62, 1, 4, 1.4)
    box(wood, s * 11, 4, 62, 11, 0.28, 2)
    box(label('梧 桐 大 学', '#e5dccb', '#4c4138'), s * 12, 1.36, 61.42, 6, 1.1, 0.07, 0, false)
    ground.disks.push({ x: s * 6.5, z: 62, r: 1 })
    for (let n = 7; n <= 18; n++) ground.disks.push({ x: s * n, z: 62, r: 1 })
    for (let z = 24; z < 62; z += 10) {
      cylinder(metal, s * 5.75, 1.85, z, 0.061, 3.7, 10)
      cylinder(0xffebb6, s * 5.75, 3.9, z, 0.125, 0.58, 10)
      cylinder(metal, s * 5.75, 4.22, z, 0.16, 0.08, 10)
      ground.disks.push({ x: s * 5.75, z, r: 0.45 })
    }
  }
  for (const [x, z] of [
    [-9, 18],
    [9, 18],
    [-10, -16],
    [10, -16],
    [7, 31],
    [7, 47],
  ]) {
    for (let n = 0; n < 4; n++) {
      box(wood, x, 0.52, z + n * 0.14, 2, 0.09, 0.12)
      if (n < 3) box(wood, x, 0.69 + n * 0.14, z + 0.48, 2, 0.115, 0.065)
    }
    for (const s of [-0.78, 0.78]) {
      box(metal, x + s, 0.265, z + 0.2, 0.09, 0.52, 0.55)
      box(metal, x + s, 0.74, z + 0.51, 0.065, 0.62, 0.07)
      ground.disks.push({ x: x + s, z: z + 0.2, r: 0.55 })
    }
    ground.disks.push({ x, z: z + 0.2, r: 0.6 })
  }
  // Volumetric-feeling shoreline, Fresnel water, and a finer timber boardwalk.
  const water=createLakeWater(art)
  mesh(parent,new T.CircleGeometry(16.6,144),water,-34,.03,34).rotation.x=-Math.PI/2
  ring(-34,34,.037,16.23,16.65,mat(0x7b8070,{roughness:.91}))
  const board=tiled('wood',1,3,0xdcc3a0)
  for(let i=0;i<240;i++){
    const a=i*TAU/240,s=Math.sin(a),c=Math.cos(a)
    box(board,-34+s*17.8,.066,34+c*17.8,.453,.14,2.7,a,false)
    if(i%4===0){
      cylinder(metal,-34+s*16.6,.56,34+c*16.6,.055,1.1,10)
      box(wood,-34+Math.sin(a+.05236)*16.6,1.12,34+Math.cos(a+.05236)*16.6,1.73,.092,.115,a)
      // Lower cable rail remains a useful physical cue near the water.
      detail.box(metal,-34+Math.sin(a+.05236)*16.6,.53,34+Math.cos(a+.05236)*16.6,1.73,.022,.027,a,false)
    }
  }
  const rocks=[0x9a9988,0xb2ad98,0x737b70,0x879182]
  const reed=mat(0x77864d,{roughness:.94,side:T.DoubleSide})
  for(let i=0;i<114;i++){
    const a=i*2.399963+random()*.15, radius=16.11+random()*.32
    const x=-34+Math.sin(a)*radius,z=34+Math.cos(a)*radius
    detail.put('shoreRock',()=>new T.IcosahedronGeometry(1,1),rocks[i%4],x,.053,z,.13+random()*.22,.065+random()*.085,.12+random()*.16,a,false)
    // Clumps are sparse and do not block the boardwalk or any destination.
    if(i%5!==0)continue
    for(let j=0;j<9;j++){
      detail.put('reed',reedGeometry,reed,x+Math.sin(j*2.4)*.36,.04,z+Math.cos(j*2.4)*.36,
        1.5+random(),.51+random()*.58,1.15,j*2.4,false)
    }
  }
  const lily=mat(0x647d3b,{roughness:.77,side:T.DoubleSide})
  const blossom=mat(0xe2c3b0,{roughness:.82})
  function lilyShape(){
    return new T.CircleGeometry(1,20,.12,TAU-.48)
  }
  for(let i=0;i<15;i++){
    const a=1.3+i*.26,r=12.3+random()*2.9
    const x=-34+Math.sin(a)*r,z=34+Math.cos(a)*r
    detail.put('lily',lilyShape,lily,x,.048,z,.23+random()*.2,.21+random()*.22,1,flat,false)
    if(i%3===0)for(let n=0;n<5;n++)
      detail.put('petal',()=>new T.SphereGeometry(1,8,5),blossom,x+.065*Math.sin(n*TAU/5),.088,z+.065*Math.cos(n*TAU/5),.075,.045,.10,n*TAU/5,false)
  }
  // Compact athletics field with individually marked rubber lanes, cross-cut turf and actual nets.
  const track=createTrackTexture(art)
  const trackBump=paint(128,128,(c,w,h)=>{
    const img=c.createImageData(w,h)
    for(let i=0;i<img.data.length;i+=4){
      const g=115+random()*47
      img.data[i]=img.data[i+1]=img.data[i+2]=g;img.data[i+3]=255
    }
    c.putImageData(img,0,0)
  })
  trackBump.colorSpace=T.NoColorSpace
  trackBump.repeat.set(36,40)
  const trackMaterial=mat(0xffffff,{map:track,bumpMap:trackBump,bumpScale:.014,roughness:.93,envMapIntensity:.26})
  floor(-58,-54,48,54,.042,trackMaterial)
  const goal=mat(0xf2eee0,{roughness:.43,metalness:.25})
  const net=mat(0xd6ddd3,{roughness:.83,transparent:true,opacity:.68,depthWrite:false})
  for(const s of [-1,1]){
    const z=-54+s*16,back=z+s*1.48
    for(const x of [-61,-55]){
      box(goal,x,1.15,z,.115,2.30,.115)
      box(goal,x,2.27,z+s*.64,.095,.095,1.40)
      box(goal,x,.10,z+s*.72,.095,.095,1.43)
      // Posts are outside the walking approach centre.
      ground.disks.push({x,z,r:.24})
    }
    box(goal,-58,2.30,z,6.10,.12,.12)
    box(goal,-58,2.18,back,6.02,.07,.07)
    box(goal,-58,.11,back,6.02,.07,.07)
    for(let n=0;n<=20;n++){
      const x=-61+n*.30
      detail.beam(net,[x,2.18,back],[x,.12,back],.008)
      detail.beam(net,[x,2.27,z],[x,2.18,back],.008)
    }
    for(let j=0;j<=8;j++){
      const y=.12+j*.2575
      detail.beam(net,[-61,y,back],[-55,y,back],.008)
      for(const x of [-61,-55])detail.beam(net,[x,y,z],[x,y,back],.008)
    }
  }
  // West spectators' terrace is outside the playable track; small scoreboard gives orientation.
  const concrete=mat(0xb1b6b4,{roughness:.88})
  const benchSeat=mat(0x537b83,{roughness:.64})
  for(let row=0;row<4;row++){
    const x=-83.9-row*.73,y=.14+row*.35
    box(concrete,x,y,-54,.74,y*2+.09,18.6)
    box(benchSeat,x,y*2+.13,-54,.57,.10,18.3,0,false)
    for(let n=0;n<25;n++)detail.box(0x3c5457,x,y*2+.19,-62.75+n*.72,.53,.018,.025,0,false)
  }
  for(const z of [-63.8,-44.2])box(concrete,-85.3,.95,z,4.2,1.9,.28)
  box(metal,-58,2.75,-79,7.7,2.3,.22)
  box(label('梧桐运动场 · 训练与休闲','#35494a','#f4edd8'),-58,2.9,-78.84,7.0,.8,.025,0,false)
  for(const x of [-61.3,-54.7])cylinder(metal,x,1.12,-79,.07,2.3,10)
  // Slender field-light standards and path-integrated wayfinding.
  for(const [x,z] of [[-79,-63],[-79,-44],[-36,-64],[-36,-44]]){
    cylinder(metal,x,4.8,z,.075,9.6,12,false)
    box(metal,x,9.62,z,1.28,.22,.40,0,false)
    detail.box(0xe6dfc9,x,9.57,z,.96,.065,.31,0,false)
    ground.disks.push({x,z,r:.26})
  }
  const leaf = keep(new T.MeshLambertMaterial({
    color:0xffffff,map:maps.leaves,alphaTest:.48,alphaToCoverage:true,side:T.DoubleSide,
    emissive:0xd5d0a2,emissiveMap:maps.leaves,emissiveIntensity:.52,
  }))
  // Bend the closest leaf clusters so their silhouette stays rounded at grazing angles.
  function canopy(segments=5) {
    const geometry = new T.PlaneGeometry(1, 1, segments, segments)
    const pos = geometry.getAttribute('position')
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        y = pos.getY(i)
      pos.setZ(i, 0.14 - 0.68 * (x * x + y * y))
    }
    geometry.computeVertexNormals()
    return geometry
  }
  function cluster(x, y, z, r, h, angle, tint, tilt = 0, cast = true) {
    const q = new T.Quaternion().setFromEuler(new T.Euler(tilt, angle, 0, 'YXZ'))
    if (r > 3 && Math.hypot(x, z) < 19)
      put('canopy', canopy, leaf, x, y, z, r, h, r, q, cast, new T.Color(tint))
    else if(r>3&&cast) put('canopy-mid',()=>canopy(3),leaf,x,y,z,r,h,r,q,cast,new T.Color(tint))
    else put('plane', () => new T.PlaneGeometry(), leaf, x, y, z, r, h, 1, q, cast, new T.Color(tint))
  }
  function tree(x, z, size, main = false, far = false) {
    if (!far) ground.disks.push({ x, z, r: size * 0.33 + 0.32 })
    const base = [x, 0, z],
      fork = [x + 0.14 * size, 2.45 * size, z - 0.12 * size]
    beam(bark, base, fork, size * 0.32, true)
    if (far) beam(bark, fork, [x, 6 * size, z], size * 0.24, true)
    const count = main ? 9 : far ? 3 : 6,
      twist = random() * TAU
    for (let i = 0; i < count; i++) {
      const a = i * 2.4 + twist,
        s = Math.sin(a) * size,
        c = Math.cos(a) * size
      const length = far ? 1.25 : 1.15 + random() * (main ? 2.65 : 1.6)
      const tip = [x + s * length, (7.95 - length * 1.25 + random()) * size, z + c * length]
      const mid = [x + s * length * 0.51, (3.15 + random() * 1.25) * size, z + c * length * 0.51]
      if (!far) {
        beam(bark, fork, mid, size * 0.114, true)
        beam(bark, mid, tip, size * 0.069, true)
        if (main) {
          const split = [tip[0] + c * 1.25, tip[1] - 0.22, tip[2] - s * 1.25]
          beam(bark, mid, split, 0.135, true)
          cluster(...split, 4.6, 4.2, a + 0.47, 0xbecb7c, -0.72)
          cluster(...split, 4.6, 4.2, a + 1.92, 0x9aa871, 0.9)
        }
      }
      const span = size * (far ? 6 : 3.5 + random()),
        tint = [0xc6c48d, 0xe1d3a0, 0xc4bb91, 0xf4d09a, 0xb1b58e][i % 5]
      cluster(...tip, span, span * 0.85, a, tint, -0.36, !far)
      if (!far) cluster(...tip, span, span * 0.85, a + 1.6, tint, -0.85)
      if (main) cluster(...tip, span, span * 0.82, a + 0.45, tint, 1.42)
    }
  }
  tree(0, 0, 1.67, true)
  for (const s of [-1, 1]) {
    for (let z = 24; z < 62; z += 7) tree(7.8 * s, z, 0.98 + random() * 0.38)
    for (let z = -20; z >= -37; z -= 7) tree(7.7 * s, z, 1.14)
    for (let z = 25; z <= 60; z += 2) {
      for (let i = 0; i < 3; i++)
        cluster(s * (7 + random()), 0.45, z + random(), 2.6, 1.28, i * 1.2, 0x93a576, -0.32)
    }
  }
  for (const [x, z] of [
    [-18, 12],
    [-22, 10],
    [-12, 20],
    [-14, 28],
    [17, 16],
    [21, 18],
    [25, 21],
    [14, 28],
    [11, 39],
    [12, 43],
    [20, -20],
    [-21, -19],
    [27, -29],
    [-32, -24],
    [19, -33],
    [-14, -36],
    [-19, 49],
    [-46, 17],
    [-49, 48],
    [-11, 55],
    [18, 55],
  ]) {
    tree(x, z, 1 + random() * 0.55)
    for (let i = 0; i < 9; i++)
      cluster(x + random() * 3 - 1.5, 0.4, z + random() * 3 - 1.5, 1.7, 1.2, i, 0x839468, -0.4)
  }
  for (let i = 0; i < 90; i++) {
    const a = (i * TAU) / 90
    tree(
      Math.sin(a) * (111 + random() * 12),
      Math.cos(a) * (105 + random() * 15),
      1.2 + random() * 1.8,
      false,
      true,
    )
  }
  for (let i = 0; i < 65; i++)
    cluster(Math.sin(i) * 3.18, 0.65, Math.cos(i) * 3.18, 1.35, 0.62, i, 0x8c974d, -0.32)
  function fallenLeaf(){
    const s=new T.Shape()
    s.moveTo(0,-.45); s.lineTo(-.12,-.18); s.lineTo(-.46,-.2);s.lineTo(-.34,.1)
    s.lineTo(-.53,.32);s.lineTo(-.13,.29);s.lineTo(0,.56);s.lineTo(.13,.29)
    s.lineTo(.51,.3);s.lineTo(.32,.08);s.lineTo(.42,-.18);s.lineTo(.1,-.19);s.lineTo(0,-.45)
    return new T.ShapeGeometry(s)
  }
  for (let i = 0; i < 320; i++) {
    const a = random() * TAU,
      r = 4.6 + random() * 14
    const q=new T.Quaternion().setFromEuler(new T.Euler(-Math.PI/2,0,a*3,'XYZ'))
    detail.put('fallenLeaf',fallenLeaf,[0xc79749,0x986a36,0xdcb561,0xb8703b][i%4],
      r*Math.cos(a),.082,r*Math.sin(a),.14,.16,1,q,false)
  }
  // Soft contact darkening anchors the planters even with the shadow map disabled.
  const shade = mat(
    0x281a10,
    {
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      map: paint(128, 128, (c) => {
        const g = c.createRadialGradient(64, 64, 4, 64, 64, 64)
        g.addColorStop(0, '#fff')
        g.addColorStop(0.68, '#fffe')
        g.addColorStop(1, '#fff0')
        c.fillStyle = g
        c.fillRect(0, 0, 128, 128)
      }),
    },
    true,
  )
  floor(0, 0, 10.8, 10.8, 0.071, shade)
  for (const o of ground.disks) if (o.r > 0.6 && o.r < 2) floor(o.x, o.z, 3.8, 3.8, 0.069, shade)
  // Low plantings, tree belts and a distant ridgeline keep the horizon continuous.
  for (let i = 0; i < 112; i++) {
    const a = i * 2.4,
      r = 103 + random() * 38
    cluster(Math.cos(a) * r, 6 + random() * 7, Math.sin(a) * r, 25, 23, Math.PI / 2 - a, 0x618068, -0.3, false)
  }
  for (let i = 0; i < 35; i++) {
    const a = (i * TAU) / 35,
      height = 24 + 18 * Math.sin(5 * a) ** 2 + random() * 12
    put(
      'hill',
      () => new T.SphereGeometry(1, 18, 11),
      0x728c7d,
      Math.cos(a) * 178,
      -4,
      Math.sin(a) * 178,
      37,
      height,
      35,
      0,
      false,
    )
  }
  for (let i = 0; i < 90; i++) {
    const a = i * 2.4,
      r = 20 + random() * 3
    const x = -34 + Math.cos(a) * r,
      z = 34 + Math.sin(a) * r
    if (i % 7 === 0 && distance({ x, z }, approach(placeFor('lake'))) > 3) tree(x, z, 0.78 + random() * 0.6)
    for (let j = 0; j < 3; j++) cluster(x, 0.48, z, 2.6, 1.75, j * 1.4, 0x759060, -0.34)
  }
  for (const [x, z] of [
    [-50, -4],
    [-49, 2],
    [-50, 9],
    [-53, 15],
    [-46, 11],
    [-58, 27],
    [-57, 34],
    [-61, 40],
    [-63, 49],
    [-58, 50],
    [-52, 54],
    [-31, 57],
    [-25, 55],
    [20, 30],
    [22, 50],
    [21, 44],
    [48, 10],
    [51, 16],
    [52, 23],
    [50, 32],
    [53, 39],
    [54, 49],
    [60, 53],
    [50, 54],
    [53, -20],
    [52, -27],
    [34, -34],
    [57, -29],
    [-29, -45],
    [-31, -56],
    [-32, -64],
    [-38, 6],
  ]) {
    tree(x, z, 1.3 + random() * 0.5)
  }
  for (const s of [-1, 1]) {
    for (let n = 0; n < 20; n++) {
      const z = -18 - n * 1.2
      for (let k = 0; k < 2; k++) cluster(s * 7.6, 0.42, z, 2.2, 1.57, k * 1.4, 0x849956, -0.32)
    }
  }
  for (const [x, z] of [
    [-12, 14],
    [12, 14],
    [-13, -12],
    [13, -12],
    [13, 24],
    [-12, 25],
    [14, 40],
    [-15, -30],
    [20, -24],
  ]) {
    floor(x, z, 6.35, 6.35, 0.071, shade)
    cylinder(stone, x, 0.1, z, 2.5, 0.23, 36)
    cylinder(0x536328, x, 0.224, z, 2.39, 0.04, 36, false)
    ground.disks.push({ x, z, r: 2.63 })
    for (let i = 0; i < 24; i++) {
      const a = i * 2.4,
        r = random() * 1.9
      cluster(
        x + Math.cos(a) * r,
        0.54,
        z + Math.sin(a) * r,
        1.7,
        0.95 + random() * 0.43,
        a,
        i % 2 ? 0x88a467 : 0xb8b758,
        -0.44,
      )
    }
    for (let n = 0; n < 24; n++) {
      const a = (n * TAU) / 24
      cluster(x + Math.cos(a) * 1.87, 0.54, z + Math.sin(a) * 1.87, 1.55, 0.9, Math.PI / 2 - a, 0x81964c, -0.27)
    }
    for(let i=0;i<16;i++){
      const a=i*2.399963,r=1.25+random()*.65
      detail.put('ornamentalGrass',reedGeometry,reed,x+Math.cos(a)*r,.24,z+Math.sin(a)*r,
        1.6,.48+random()*.36,1.8,a,false)
    }
    for (let n = 0; n < 58; n++) {
      const a = n * 2.4,
        r = 1.74 + random() * 0.26
      put(
        'bloom',
        () => new T.IcosahedronGeometry(1, 0),
        n % 3 ? 0xffe6ac : 0xf6bc68,
        x + Math.cos(a) * r,
        0.81 + random() * 0.13,
        z + Math.sin(a) * r,
        0.09,
        0.085,
        0.09,
        a,
        false,
      )
    }
  }
  // Small non-blocking accent gardens in the courtyard wings, tested against existing tree disks.
  // Building approach (centre) remains clear and route mapping is untouched.
  for(const p of buildings.filter(p=>p.id!=='library')){
    for(const side of [-1,1]){
      const point=offset(p,side*(p.width/2-2.1),13.1)
      if(!ground.walkable(point.x,point.z)||ground.disks.some(o=>distance(o,point)<o.r+1.35))continue
      const {x,z}=point
      cylinder(stone,x,.13,z,1.36,.26,32)
      cylinder(tiled('grass',1,1),x,.269,z,1.24,.045,32,false)
      ground.disks.push({x,z,r:1.48})
      for(let i=0;i<11;i++){
        const a=i*2.399963,r=.36+random()*.55
        detail.put('gardenGrass',reedGeometry,reed,x+Math.cos(a)*r,.29,z+Math.sin(a)*r,1.7,.57+random()*.39,1.7,a,false)
        detail.put('gardenBud',()=>new T.IcosahedronGeometry(1,0),[0xe2c27a,0xb97756,0xede3bc][i%3],
          x+Math.sin(a)*r,.53+random()*.11,z+Math.cos(a)*r,.07,.07,.07,a,false)
      }
    }
  }
  // Bicycle racks close to the two busiest staircases.
  for (const p of buildings.filter((p) => p.id === 'library' || p.id === 'union')) {
    for (let i = 0; i < 5; i++) {
      const point = offset(p, p.id === 'library' ? 11 + i * 0.85 : -11 - i * 0.85, 10.5)
      transform.position.set(point.x, 0.06, point.z)
      transform.rotation.y = p.angle + 0.92
      const frame = [metal, 0x719698, 0xc2b4a0, 0x335e72, 0xcfa35e][i]
      for (const n of [-0.55, 0.55]) {
        put('tyre', () => new T.TorusGeometry(0.33, 0.027, 6, 24), metal, n, 0.34, 0, 1, 1, 1, 0, false)
        for (let j = 0; j < 6; j++) {
          const x = 0.31 * Math.cos((j * Math.PI) / 6),
            y = 0.31 * Math.sin((j * Math.PI) / 6)
          beam(stone, [n - x, 0.34 - y, 0], [n + x, 0.34 + y, 0], 0.005)
        }
      }
      const a = [-0.55, 0.34, 0],
        b = [-0.09, 0.33, 0],
        c = [-0.2, 0.88, 0],
        d = [0.42, 0.83, 0]
      for (const [u, v] of [
        [a, b],
        [b, c],
        [c, a],
        [c, d],
        [b, d],
        [
          [0.55, 0.34, 0],
          [0.36, 1.1, 0],
        ],
      ])
        beam(frame, u, v, 0.024)
      box(metal, -0.2, 0.91, 0, 0.24, 0.06, 0.16)
      box(metal, 0.36, 1.1, 0, 0.045, 0.05, 0.58)
      ground.disks.push({ ...point, r: 0.85 })
    }
  }
  transform.position.set(0, 0, 0)
  transform.rotation.y = 0
  flush()
  detail.flush()
  return {
    targets,water,
    setQuality(profile){
      detailEnabled=profile.detail
      detailGroup.visible=profile.detail
      detailDistance=profile.detailDistance
      water.uniforms.quality.value=profile.detail?1:0
      if(Boolean(trackMaterial.bumpMap)!==profile.normals){
        trackMaterial.bumpMap=profile.normals?trackBump:null
        trackMaterial.needsUpdate=true
      }
      if(!profile.detail) districtDetails.forEach(d=>d.group.visible=false)
    },
    detailZones(){return districtDetails.filter(d=>d.group.visible).map(d=>d.p.id)},
    updateDetail(camera,aerial){
      detailGroup.visible=detailEnabled&&!aerial
      for(const d of districtDetails)d.group.visible=!aerial&&detailDistance>0&&Math.hypot(camera.x-d.p.x,camera.z-d.p.z)<detailDistance
    }
  }
}
