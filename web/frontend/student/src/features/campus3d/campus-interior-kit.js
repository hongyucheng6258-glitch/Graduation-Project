import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const palettes=[0xb77b57,0x688c8e,0xd4ba7c,0x72917f,0x8e7895,0x697f9b]
const font=' "PingFang SC", "Noto Sans CJK SC", sans-serif'
const woodFloorCache=new WeakMap()
function woodFloor(art){
 if(woodFloorCache.has(art))return woodFloorCache.get(art)
 const texture=art.paint(768,768,(c,w,h)=>{
  let seed=251
  const random=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
  c.fillStyle='#796c58';c.fillRect(0,0,w,h)
  const plank=128
  for(let x=0;x<w;x+=plank){
   let y=-90-random()*130
   while(y<h){
    const len=180+random()*230,t=40+random()*9
    const g=c.createLinearGradient(x,y,x+plank,y)
    g.addColorStop(0,'hsl(34,22%,'+(t+12)+'%)');g.addColorStop(.22,'hsl(35,23%,'+(t+18)+'%)')
    g.addColorStop(.78,'hsl(34,22%,'+(t+17)+'%)');g.addColorStop(1,'hsl(33,24%,'+(t+10)+'%)')
    c.fillStyle=g;c.fillRect(x+.9,y+.7,plank-1.8,len-1.5)
    c.save();c.beginPath();c.rect(x+1,y+1,plank-2,len-2);c.clip()
    for(let n=0;n<90;n++){
      const xx=x+random()*plank,yy=y+random()*len
      c.strokeStyle=random()>.5?'#74634b12':'#e5d2b519';c.lineWidth=.6+random()*1.2
      c.beginPath();c.moveTo(xx,yy);c.bezierCurveTo(xx+1,yy+32,xx-2,yy+62,xx+2,yy+100+random()*80);c.stroke()
    }
    c.restore();y+=len
   }
  }
 })
 texture.repeat.set(3,3)
 woodFloorCache.set(art,texture)
 return texture
}
function hex(value){return '#'+new T.Color(value).getHexString(T.SRGBColorSpace)}

export function createInteriorKit(art,service,design){
  const scene=new T.Scene(), detailGroup=new T.Group(), targets=[]
  scene.add(detailGroup)
  const batch=art.batch(scene), detail=art.batch(detailGroup)
  const {box,cylinder,put,beam}=batch, dbox=detail.box
  const M={
    accent:art.mat(design.accent,{roughness:.55,metalness:.12}),
    wall:art.mat(design.wall,{roughness:.9}),
    trim:art.mat(design.style==='code'?0x303f49:0xf0e8db,{roughness:.78}),
    wood:art.tiled('wood',2,1,0xe2c9a8), oak:art.tiled('wood',3,2,0xeacda9),
    metal:art.mat(0x34434a,{roughness:.42,metalness:.48}),
    ivory:art.mat(0xf2e6d2,{roughness:.85}),
    paper:art.mat(0xf5efdf,{roughness:.97}),
    cloth:art.mat(design.accent,{roughness:.92}),
    glass:art.mat(0x9bb7c7,{roughness:.19,metalness:.23,transparent:true,opacity:.28,depthWrite:false,envMapIntensity:.9}),
    light:art.mat(design.key,{emissive:design.key,emissiveIntensity:.7,roughness:.48}),
    screen:art.mat(0x24353f,{roughness:.32,metalness:.14}),
  }
  let shadowMat,ambientMonitorMat
  function softShadow(x,z,w,d){
    shadowMat ||=art.mat(0x342b25,{map:art.paint(128,128,(c,w,h)=>{
      const g=c.createRadialGradient(w/2,h/2,5,w/2,h/2,w/2)
      g.addColorStop(0,'#ffffffbc');g.addColorStop(.63,'#ffffff55');g.addColorStop(1,'#ffffff00')
      c.fillStyle=g;c.fillRect(0,0,w,h)
    }),transparent:true,opacity:.22,depthWrite:false},true)
    const plane=art.mesh(scene,new T.PlaneGeometry(w,d),shadowMat,x,.006,z)
    plane.rotation.x=-Math.PI/2
  }
  function round(m,x,y,z,w,h,d,yaw=0,r=.035){
    put('interior-round-'+[w,h,d,r].join('/'),()=>new RoundedBoxGeometry(w,h,d,2,r),m,x,y,z,1,1,1,yaw)
  }
  function titlePlate(text,x,y,z,w=4.5,h=.48,rotation=0){
    const label=art.label(text,hex(design.accent),'#fff2df')
    const mesh=art.mesh(scene,new T.PlaneGeometry(w,h),label,x,y,z)
    mesh.rotation.y=rotation
    return mesh
  }
  function offset(x,z,yaw,d){
    return [x+Math.sin(yaw)*d,z+Math.cos(yaw)*d]
  }
  function boardTexture(label,items,kind,title,width,height){
    const w=900,h=Math.min(780,Math.max(270,Math.round(w*height/width)))
    return art.paint(w,h,(c,w,h)=>{
      const dark=kind==='screen'||kind==='code'
      const bg=dark?'#203b47':kind==='art'?'#faf1e4':'#f4efe3'
      const ink=dark?'#e5f1ec':'#274741'
      const muted=dark?'#9fc4c8':'#5c6e68',accent=hex(design.accent)
      c.fillStyle=bg;c.fillRect(0,0,w,h)
      c.fillStyle=accent;c.fillRect(0,0,w,h*.105)
      c.fillStyle='#fff1dc';c.font='600 '+Math.round(h*.060)+'px'+font;c.fillText(service.room+'  ·  '+label,w*.045,h*.076,w*.91)
      c.fillStyle=ink;c.font='650 '+Math.round(Math.min(w*.065,h*.114))+'px'+font
      c.fillText(title||design.board,w*.045,h*.25,w*.91)
      c.fillStyle=muted;c.font='400 '+Math.round(h*.054)+'px'+font
      c.fillText('点击本设施，打开真实服务',w*.045,h*.34,w*.91)
      const list=items.length?items:design.cards
      if(kind==='art'){
        const colors=['#cc8a57','#6d9b91','#697eab']
        list.slice(0,3).forEach((item,i)=>{
          const cw=w*.287,left=w*.046+i*w*.31,top=h*.41
          c.fillStyle='#e6dfd1';c.fillRect(left,top,cw,h*.45)
          c.fillStyle=colors[i%3];c.beginPath();c.arc(left+cw*.5,top+h*.16,h*.1,0,Math.PI*2);c.fill()
          c.strokeStyle=colors[(i+1)%3];c.lineWidth=h*.02;c.beginPath();c.moveTo(left+cw*.15,top+h*.30);c.lineTo(left+cw*.82,top+h*.08);c.stroke()
          c.fillStyle=ink;c.font='600 '+Math.round(h*.058)+'px'+font;c.fillText(item,left+cw*.08,top+h*.39,cw*.84)
        })
      }else if(kind==='code'){
        const x=w*.06,y=h*.42
        c.fillStyle='#102932';c.fillRect(x,y,w*.88,h*.44)
        c.font=Math.round(h*.058)+'px Menlo, monospace'
        const lines=['// 输入示例代码','function check(input) {','  return review(input);','}']
        lines.forEach((line,i)=>{c.fillStyle=['#7ba9a0','#d6be83','#b6d7cd','#a4b8ba'][i];c.fillText(line,x+w*.035,y+h*.085+i*h*.085,w*.80)})
      }else{
        const cw=w*.285
        list.slice(0,3).forEach((item,i)=>{
          const x=w*.046+i*w*.31,y=h*.40
          c.fillStyle=dark?'#34545f':i%2?'#e9e2d4':'#e0e6d9'
          c.fillRect(x,y,cw,h*.40)
          c.fillStyle=dark?'#e2bd82':accent;c.font='650 '+Math.round(h*.095)+'px'+font;c.fillText('0'+(i+1),x+w*.018,y+h*.13)
          c.fillStyle=ink;c.font='650 '+Math.round(h*.072)+'px'+font;c.fillText(item,x+w*.018,y+h*.27,cw-w*.036)
        })
      }
      c.fillStyle=muted;c.font='400 '+Math.round(h*.05)+'px'+font
      c.fillText('梧桐校园 · 服务入口',w*.045,h*.935,w*.91)
    })
  }
  function target(mesh,label){
    const idx=design.stations.indexOf(label)
    if(idx<0)throw new Error('Unexpected room station '+service.id+' / '+label)
    mesh.userData.station={id:service.id+'-'+(idx+1),label,serviceId:service.id}
    targets.push(mesh)
    return mesh
  }
  function board(label,x,y,z,w,h,rotation=0,kind='paper',items=design.cards,title=design.board){
    box(M.metal,x,y,z,w+.13,h+.13,.115,rotation)
    const [px,pz]=offset(x,z,rotation,.066)
    const panel=art.mesh(scene,new T.PlaneGeometry(w,h),art.mat(0xffffff,{map:boardTexture(label,items,kind,title,w,h),toneMapped:false},true),px,y,pz)
    panel.rotation.y=rotation
    return target(panel,label)
  }
  function tag(label,x,y,z,w=1.85,h=.39,rotation=0){
    box(M.accent,x,y,z,w+.07,h+.07,.075,rotation, false)
    const [px,pz]=offset(x,z,rotation,.048)
    return target(titlePlate(label,px,y,pz,w,h,rotation),label)
  }
  function hit(label,x,y,z,w,h,d,rotation=0){
    const object=art.mesh(scene,new T.BoxGeometry(w,h,d),art.mat(0,{visible:false}),x,y,z)
    object.rotation.y=rotation
    return target(object,label)
  }
  function bench(x,z,w=1.8,d=.65,mat=M.cloth){
    round(mat,x,.48,z,w,.16,d)
    for(const s of [-1,1])box(M.metal,x+s*(w/2-.16),.22,z,.065,.44,d*.70)
    softShadow(x,z,w*1.19,d*1.7)
  }
  function chair(x,z,yaw=0){
    function at(u,v){return {x:x+Math.cos(yaw)*u+Math.sin(yaw)*v,z:z-Math.sin(yaw)*u+Math.cos(yaw)*v}}
    round(M.cloth,x,.48,z,.54,.10,.56,yaw,.035)
    const back=at(0,.24)
    round(M.cloth,back.x,.84,back.z,.54,.64,.09,yaw,.04)
    for(const a of [-.19,.19])for(const b of [-.19,.19]){
      const p=at(a,b);box(M.metal,p.x,.225,p.z,.045,.43,.045,0,false)
    }
  }
  function desk(x,z,w=2.0,d=.95,m=M.oak){
    round(m,x,.79,z,w,.115,d,0,.035)
    for(const side of [-1,1])for(const end of [-1,1])
      box(M.metal,x+side*(w/2-.13),.37,z+end*(d/2-.13),.055,.74,.055,0,false)
    softShadow(x,z,w*1.22,d*1.58)
  }
  function counter(label,x=0,z=-2.65,w=3.0,mat=M.accent){
    round(mat,x,.48,z,w,.96,.83,0,.045)
    round(M.oak,x,1.00,z,w+.14,.11,.95,0,.035)
    tag(label,x,.54,z+.44,Math.min(w*.78,2.30),.36)
    hit(label,x,.50,z,w,1.05,.89)
    softShadow(x,z,w*1.2,1.4)
  }
  function monitor(x,z,label=null,kind='screen',yaw=0,w=1.02){
    box(M.metal,x,.85,z,.36,.08,.32,yaw,false)
    box(M.metal,x,1.04,z,.075,.36,.075,0,false)
    if(label)board(label,x,1.42,z,w,w*.58,yaw,kind)
    else{
      box(M.screen,x,1.42,z,w,.63,.085,yaw,false)
      const [px,pz]=offset(x,z,yaw,.056)
      ambientMonitorMat ||= art.mat(0xffffff,{map:art.paint(384,216,(c,w,h)=>{
        c.fillStyle='#20353f';c.fillRect(0,0,w,h)
        c.fillStyle=hex(design.accent);c.fillRect(0,0,w,37)
        c.fillStyle='#eff1e4';c.font='600 18px'+font;c.fillText('校园服务终端',15,25)
        for(let i=0;i<4;i++){
          c.fillStyle=i%2?'#77959a':'#52777f';c.fillRect(19,56+i*33,i%2?224:274,9)
          c.fillStyle='#aabfc1';c.fillRect(19,69+i*33,129+i*27,4)
        }
        c.fillStyle='#d7c9a5';c.fillRect(289,172,72,22)
      }),toneMapped:false},true)
      const display=art.mesh(scene,new T.PlaneGeometry(w-.11,.51),ambientMonitorMat,px,1.42,pz);display.rotation.y=yaw
    }
  }
  function book(x,y,z,color=0x8d9c8b,w=.28,d=.36){
    dbox(color,x,y,z,w,.047,d,0,false)
    dbox(M.paper,x,y+.027,z,w*.92,.024,d*.93,0,false)
  }
  function pot(x,z,r=.24){
    cylinder(M.ivory,x,.19,z,r,.36,16)
    cylinder(0x5b4e38,x,.37,z,r*.88,.028,15,false)
    const greens=[0x58816e,0x74947f,0x4c7262]
    for(let i=0;i<6;i++){
      const a=i*2.399963
      detail.beam(greens[i%3],[x,.39,z],[x+Math.sin(a)*.30,.83+(i%3)*.10,z+Math.cos(a)*.30],.028,true)
      detail.put('interior-leaf',()=>new T.SphereGeometry(1,8,5),greens[i%3],
        x+Math.sin(a)*.30,.84+(i%3)*.10,z+Math.cos(a)*.30,.17,.055,.13,a,false)
    }
  }
  function sideShelf(side,z,kind='books',h=3.15){
    const x=side*4.55
    box(M.wood,x,h/2,z,.59,h,1.55)
    for(let row=0;row<4;row++){
      const y=.4+row*(h-.55)/4
      box(M.wood,side*4.12,y,z,.49,.075,1.46)
      if(kind==='boxes'){
        for(let j=0;j<3;j++){
          const zz=z-.44+j*.44
          box(palettes[(row+j)%6],side*4.04,y+.24,zz,.29,.40,.35,0,false)
          dbox(M.ivory,side*3.88,y+.27,zz,.018,.08,.16,0,false)
        }
      }else if(kind==='cards'){
        for(let j=0;j<4;j++){
          box(palettes[(row+j)%6],side*4.06,y+.20,z-.48+j*.31,.19,.33,.22,0,false)
        }
      }else{
        for(let j=0;j<8;j++){
          const bh=.22+((j*3+row*5)%7)*.037
          box(palettes[(j+row)%6],side*4.01,y+bh/2+.04,z-.59+j*.16,.28,bh,.095,0,false)
        }
      }
    }
  }
  function backLockers(cols=5,rows=3,xCenter=0){
    const unit=.91, hunit=.77
    for(let col=0;col<cols;col++)for(let row=0;row<rows;row++){
      const x=xCenter+(col-(cols-1)/2)*unit,y=.48+row*hunit
      box(M.wood,x,y,-5.53,.88,.71,.58)
      box(palettes[(row+col)%6],x,y,-5.22,.79,.62,.065,0,false)
      dbox(M.metal,x+.21,y,-5.17,.11,.042,.043,0,false)
      dbox(M.ivory,x-.12,y+.18,-5.18,.15,.075,.012,0,false)
    }
  }
  function tableRound(x,z,r=.83){
    cylinder(M.wood,x,.78,z,r,.10,28)
    cylinder(M.metal,x,.36,z,.065,.73,12,false)
    cylinder(M.metal,x,.055,z,r*.54,.07,20,false)
    softShadow(x,z,r*2.3,r*2.3)
  }
  function photoFrame(x,y,z,w,h,rotation=0,path=service.image){
    box(M.wood,x,y,z,w+.13,h+.13,.085,rotation,false)
    if(path){
      const [px,pz]=offset(x,z,rotation,.051)
      const image=art.mesh(scene,new T.PlaneGeometry(w,h),art.mat(0xffffff,{map:art.image(path,w/h),toneMapped:false},true),px,y,pz)
      image.rotation.y=rotation
    } else {
      const [px,pz]=offset(x,z,rotation,.05)
      const image=art.mesh(scene,new T.PlaneGeometry(w,h),art.mat(0xffffff,{map:boardTexture(design.title,design.cards,'art',design.title,w,h),toneMapped:false},true),px,y,pz)
      image.rotation.y=rotation
    }
  }

  // A consistent 10x12 m safety envelope keeps all entrance and camera state contracts intact.
  scene.background=new T.Color(design.wall)
  const hemi=new T.HemisphereLight(design.key,design.style==='code'?0x39434b:0xb0a18b,design.style==='code'?.52:.74)
  const key=new T.DirectionalLight(design.key,1.70);key.position.set(-4,5,2.5)
  const fill=new T.DirectionalLight(0xd3e2f3,.30);fill.position.set(4,4,-2)
  scene.add(hemi,key,fill)
  const floor=design.floor==='wood'?art.mat(design.tone,{map:woodFloor(art),roughness:.80,envMapIntensity:.45}):art.tiled(design.floor,4,4,design.tone)
  box(floor,0,-.09,0,10,.18,12)
  box(M.trim,0,4.28,0,10,.16,12)
  box(M.wall,0,2.10,-5.96,10,4.2,.18)
  box(M.wall,0,2.10,5.96,10,4.2,.18)
  for(const s of [-1,1]){
    box(M.wall,s*4.98,2.10,0,.16,4.2,12)
    box(M.trim,s*4.84,.116,0,.075,.22,11.8,0,false)
  }
  // An accent wall, window reveals and ceiling treatment are tailored by architectural family.
  if(['atrium','gallery','events','seminar','review','studio'].includes(design.style)){
    box(M.accent,0,2.01,-5.80,8.4,3.65,.15)
    box(M.wood,0,.27,-5.63,8.45,.54,.16)
    for(const x of [-4,-2,0,2,4])box(M.wood,x,4.10,0,.095,.14,11.6,0,false)
    for(const s of [-1,1]){
      box(M.light,s*2.8,3.92,-.8,.12,.045,5.8,0,false)
      box(M.wood,s*4.79,1.8,.4,.11,3.34,7.4,0,false)
    }
  }else if(['ai','code','acoustic'].includes(design.style)){
    box(M.accent,0,2.17,-5.8,8.75,3.82,.17)
    for(let i=-3;i<=3;i++){
      box(M.trim,i*1.35,4.12,0,.45,.13,11.6,0,false)
      box(M.light,i*1.35,4.04,0,.065,.025,9.3,0,false)
    }
    for(const s of [-1,1])for(let i=0;i<5;i++)
      box(M.accent,s*4.84,2.26,-4.4+i*2.04,.15,1.1,1.52,0,false)
  }else{
    box(M.accent,0,1.04,-5.79,8.68,1.83,.16)
    box(M.wood,0,2.01,-5.68,8.7,.075,.14,0,false)
    for(const s of [-1,1]){
      box(M.trim,s*2.0,4.12,0,1.30,.15,10.9,0,false)
      box(M.light,s*2.0,4.03,0,.85,.035,9.9,0,false)
    }
  }
  // Floor joints and trim make room scale read at eye height; only the trims reduce in low mode.
  if(design.floor!=='wood')for(const x of [-3.3,3.3])box(M.accent,x,.004,0,.12,.009,11.5,0,false)
  titlePlate(service.room+' · '+design.title,0,3.99,-5.28,4.5,.36)
  function finish(){
    batch.flush();detail.flush()
    return {scene,targets,design,setQuality(profile){detailGroup.visible=profile.detail}}
  }
  return {scene,M,box,cylinder,round,detail,dbox,softShadow,board,tag,hit,bench,chair,desk,counter,monitor,book,pot,sideShelf,backLockers,tableRound,photoFrame,titlePlate,finish}
}
