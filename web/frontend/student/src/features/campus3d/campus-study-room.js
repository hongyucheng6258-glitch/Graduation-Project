import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

// Dedicated A103 study collaboration room. Service routing remains in the Vue workspace.
export function buildStudyRoom(art){
  const scene=new T.Scene(), targets=[]
  function station(object,index,label){
    object.userData.station={id:'partner-'+index,label,serviceId:'partner'}
    targets.push(object)
    return object
  }
  scene.background=new T.Color(0xe0e3df)
  scene.add(new T.HemisphereLight(0xdcecff,0xb49b80,.66))
  const sun=new T.DirectionalLight(0xffe3be,2.45)
  sun.position.set(-5,5,3)
  scene.add(sun)
  const fill=new T.DirectionalLight(0xcbe5ff,.35)
  fill.position.set(7,4,-2)
  scene.add(fill)
  const lamp=new T.SpotLight(0xffe3b6,32,14,1.05,.5,1.5)
  lamp.position.set(-2.9,3.95,2.4)
  lamp.target.position.set(.4,0,-1.2)
  lamp.castShadow=true
  lamp.shadow.mapSize.set(1024,1024)
  lamp.shadow.normalBias=.022
  lamp.shadow.bias=-.0002
  scene.add(lamp,lamp.target)
  art.keep(lamp.shadow)
  const {box,cylinder,put,flush}=art.batch(scene)
  function rounded(m,x,y,z,w,h,d,r=.035){
    put('rounded-'+[w,h,d,r].join('/'),()=>new RoundedBoxGeometry(w,h,d,2,r),m,x,y,z,1,1,1,0)
  }
  const wood=art.tiled('wood',2,1,0xe9d1b0)
  const oak=art.tiled('wood',4,4,0xf6dfbf)
  const stone=art.tiled('stone',2,2,0xc8bcac)
  const sage=art.mat(0x728c76,{roughness:.93})
  const ivory=art.mat(0xf3e8d8,{roughness:.87})
  const teal=art.mat(0x245d59,{roughness:.63})
  const steel=art.mat(0x343f41,{roughness:.43,metalness:.6})
  const light=art.mat(0xffe8bc,{emissive:0xffdba0,emissiveIntensity:1.2,roughness:.45})
  const paper=art.mat(0xf0e8d5,{roughness:.95})
  const bookColors=[0xb56a46,0x4b8181,0xccc396,0x5f7760,0x466382,0xc2a07b]
  box(oak,0,-.09,0,10,.18,12)
  // Joins between staggered planks give the floor physical scale at eye level.
  const seam=art.mat(0x674c34,{roughness:.91})
  for(let x=-4.7;x<4.9;x+=.48){
    box(seam,x,.003,0,.008,.004,11.9,0,false)
    for(let z=-5.8+(Math.round(x/.48)%3+3)%3*.67;z<5.8;z+=2.1)
      box(seam,x+.24,.004,z,.47,.004,.008,0,false)
  }
  box(ivory,0,4.3,0,10,.18,12)
  box(ivory,0,2.1,5.92,10,4.2,.2)
  box(ivory,0,2.1,-5.95,10,4.2,.2)
  for(const side of [-1,1]) {
    box(wood,side*4.93,.15,0,.13,.28,12)
    box(ivory,side*4.99,2.1,0,.16,4.2,12)
  }
  // Large left-hand window wall: a recessed panorama behind visible mullions, sill,
  // and actual oak shelving; the panorama is the existing project-owned campus image.
  const backdrop=art.image('/images/campus-v2.webp',3.6)
  const landscape=art.mat(0xffffff,{map:backdrop,toneMapped:false},true)
  box(landscape,-4.88,2.4,.5,.04,2.68,8,0,false)
  for(let z=-3.5;z<=4.6;z+=1.35) box(steel,-4.78,2.4,z,.14,2.82,.065,0,false)
  for(const y of [1,3.79])box(wood,-4.73,y,.5,.42,.14,8.25)
  box(ivory,-4.77,2.42,4.57,.20,2.7,.19)
  // Right-side book wall: physical shelves and varying books, not a wall photograph.
  for(let z=-4.35;z<4.5;z+=1.22){
    box(wood,4.55,1.87,z,.63,3.26,1.18)
    for(let row=0;row<5;row++){
      const y=.36+row*.61
      box(wood,4.12,y,z,.50,.077,1.12)
      for(let n=0;n<8;n++){
        const height=.24+((n*13+row*7+Math.round(z*8))%7+7)%7*.035
        box(bookColors[(n+row)%6],4.01,y+height/2+.04,z-.44+n*.125,.28,height,.09+(n%3)*.012,0,false)
      }
    }
  }
  // Acoustic ceiling rails, pendants, meeting-zone surround.
  for(let i=-4;i<=4;i++) box(wood,i*.94,4.12,0,.075,.14,11.6,0,false)
  for(const side of [-1,1])for(const z of [-2.6,1.5]){
    cylinder(steel,side*2.75,3.71,z,.018,.78,10,false)
    box(steel,side*2.75,3.28,z,1.48,.14,.33,0,false)
    box(light,side*2.75,3.195,z,1.39,.035,.24,0,false)
  }
  // A small contact-decal map anchors furniture under the static lighting (no expensive AO pass).
  const contact=art.mat(0x382a20,{map:art.paint(128,128,(c,w,h)=>{
    const g=c.createRadialGradient(w/2,h/2,4,w/2,h/2,w/2)
    g.addColorStop(0,'#ffffffc8');g.addColorStop(.65,'#ffffff70');g.addColorStop(1,'#ffffff00')
    c.fillStyle=g;c.fillRect(0,0,w,h)
  }),transparent:true,opacity:.27,depthWrite:false},true)
  function shadow(x,z,w,d){
    const plane=art.mesh(scene,new T.PlaneGeometry(w,d),contact,x,.007,z)
    plane.rotation.x=-Math.PI/2
  }
  function book(x,y,z,c){
    box(c,x,y,z,.25,.045,.33,0,false)
    box(paper,x,y+.025,z,.22,.025,.31,0,false)
  }
  function chair(x,z,side){
    rounded(sage,x,.48,z,.54,.12,.56,.035)
    rounded(sage,x+side*.25,.83,z,.08,.62,.56,.032)
    for(const xx of [-.19,.19])for(const zz of [-.2,.2])
      box(steel,x+xx,.21,z+zz,.035,.45,.035,0,false)
  }
  // Two real collaborative tables and four chairs per side; wide central path stays clear.
  for(const side of [-1,1]){
    const x=side*3.11
    shadow(x,.55,3.15,6.2)
    rounded(wood,x,.77,.55,1.62,.13,4.48,.035)
    box(teal,x,.6,.55,1.46,.18,4.23,0,false)
    for(const z of [-1.38,2.48])for(const d of [-.63,.63])box(steel,x+d,.37,z,.055,.72,.055,0,false)
    for(const z of [-.75,1.53]){
      chair(side*2.19,z,-side);chair(side*4.02,z,side)
      book(x-.35,.87,z+.3,bookColors[(z>0?1:3)])
      box(paper,x+.35,.86,z-.34,.34,.018,.25,0,false)
      box(steel,x+.35,.876,z-.35,.024,.018,.31,0,false)
    }
    box(steel,x,.87,.45,.68,.05,.47,0,false)
    box(teal,x,1.16,.66,.68,.52,.055,0,false)
    box(light,x,1.17,.628,.59,.43,.012,0,false)
  }
  // Back wall: helpful prompts, board and group workspace entry.
  box(teal,0,2.22,-5.73,7.82,3.54,.18)
  box(wood,0,.67,-5.47,7.54,.95,.32)
  box(ivory,0,2.3,-5.58,6.82,2.38,.10)
  const board=art.paint(1024,432,(c,w,h)=>{
    c.fillStyle='#f4f0e4';c.fillRect(0,0,w,h)
    c.fillStyle='#254f50';c.font='600 58px "PingFang SC",sans-serif';c.fillText('今天一起学习什么？',65,92)
    c.fillStyle='#62776e';c.font='26px "PingFang SC",sans-serif';c.fillText('图书馆  A103  学习协作室',66,139)
    const cards=[['01','一起自习','选择时间与地点'],['02','组队学习','查找志同道合的同学'],['03','讨论计划','交流学习进度']]
    cards.forEach(([n,title,sub],i)=>{
      const x=65+i*305;c.fillStyle='#e2e8dc';c.fillRect(x,181,279,175)
      c.fillStyle='#35635d';c.font='600 35px "PingFang SC",sans-serif';c.fillText(n,x+18,224);c.fillText(title,x+18,271)
      c.fillStyle='#57706b';c.font='20px "PingFang SC",sans-serif';c.fillText(sub,x+18,317)
    })
  })
  const boardMesh=art.mesh(scene,new T.PlaneGeometry(6.55,2.17),art.mat(0xffffff,{map:board,toneMapped:false},true),0,2.30,-5.50)
  station(boardMesh,1,'搭子信息墙')
  box(light,0,3.7,-5.49,6.7,.045,.13,0,false)
  const entry=art.label('学习搭子 · 打开服务','#245d59','#fff2d4')
  box(wood,0,.44,-2.3,3.8,.88,.79)
  rounded(stone,0,.92,-2.3,3.96,.10,.93,.035)
  const label=art.mesh(scene,new T.PlaneGeometry(2.6,.48),entry,0,.53,-1.89)
  station(label,2,'学习桌')
  station(art.mesh(scene,new T.BoxGeometry(3.96,1,.94),art.mat(0,{visible:false}),0,.5,-2.3),2,'学习桌')
  // Visually accessible local desk screen, with the same service action as the wall board.
  box(steel,0,1.01,-2.3,.5,.07,.40,0,false)
  box(steel,0,1.37,-2.4,1.18,.68,.075,0,false)
  const tablet=art.paint(640,360,(c,w,h)=>{
    c.fillStyle='#173c3d';c.fillRect(0,0,w,h)
    c.fillStyle='#e7e3cc';c.font='600 46px "PingFang SC",sans-serif';c.fillText('学习搭子',43,78)
    c.font='26px "PingFang SC",sans-serif';c.fillText('找到与你同频的学习伙伴',43,135)
    c.fillStyle='#9ebda9';c.fillRect(43,188,554,103)
    c.fillStyle='#173c3d';c.font='600 38px "PingFang SC",sans-serif';c.fillText('打开服务  →',193,252)
  })
  station(art.mesh(scene,new T.PlaneGeometry(1.09,.58),art.mat(0xffffff,{map:tablet,toneMapped:false},true),0,1.37,-2.355),2,'学习桌')
  const seatLabel=art.label('座位牌 · 学习搭子','#315e59','#fff2df')
  for(const s of [-1,1]){
    box(steel,s*3.11,1.13,2.6,.95,.42,.055,0,false)
    station(art.mesh(scene,new T.PlaneGeometry(.89,.35),seatLabel,s*3.11,1.13,2.638),3,'座位牌')
  }
  shadow(0,-2.3,4.8,2.4)
  flush()
  return {scene,targets}
}
