// Each location has an individual architectural language without changing its business service IDs.
// All shapes, posters and PBR materials are generated locally.
export const DISTRICTS = Object.freeze({
  union: {
    shell: 0xd9a88f, trim: 0x9c5339, accent: 0xa64d32, metal: 0x343b3b,
    frontage: '学生活动中心', subtitle: '活动 · 动态 · 创意', bay: 4.15,
    programs: ['校园活动', '动态广场', '你画我猜'],
  },
  study: {
    shell: 0xe8e5da, trim: 0xc5d0d3, accent: 0x405f91, metal: 0x34464f,
    frontage: '教学楼', subtitle: 'AI 学习 · 编程 · 复习', bay: 4.3,
    programs: ['AI 答疑', '代码纠错', '错题本'],
  },
  life: {
    shell: 0xe4ddc3, trim: 0xc7c6ac, accent: 0x376d5b, metal: 0x374b47,
    frontage: '生活服务中心', subtitle: '闲置互换 · 失物招领', bay: 4.0,
    programs: ['闲置互换', '物品登记', '失物招领'],
  },
  office: {
    shell: 0xe5d7be, trim: 0xc6b99f, accent: 0x4b666c, metal: 0x3e4544,
    frontage: '行政楼', subtitle: '通知公告 · 校园通信', bay: 3.9,
    programs: ['校园公告', '综合服务', '消息中心'],
  },
})

export function districtShell(art,id) {
  const p=DISTRICTS[id]
  return id==='union' ? art.tiled('brick',6,3,0xf3d9cd) : art.mat(p.shell,{roughness:.86})
}

export function buildDistrictFront(art, p, facade, primary, detail) {
  const spec=DISTRICTS[p.id], {box}=primary, dbox=detail.box
  const w=p.width,h=p.floors*3.6+1.9
  const frame=art.mat(spec.metal,{roughness:.35,metalness:.62})
  const stone=art.mat(spec.trim,{roughness:.78})
  const accent=art.mat(spec.accent,{roughness:.52,metalness:.12})
  const glazing=art.mat(0x9bbaca,{roughness:.15,metalness:.26,transparent:true,opacity:.26,depthWrite:false,envMapIntensity:1.15})
  const panes=[0xb8ccda,0xafc5cf,0xc1d3d7,0xa5bbc9].map(c=>art.mat(c,{map:art.maps.facadeGlass,roughness:.22,metalness:.36,envMapIntensity:1.08}))
  const dark=art.mat(0x4b514e,{roughness:.83})
  const warm=art.mat(0xe7cc96,{emissive:0xffd79a,emissiveIntensity:.5,roughness:.72})
  const oak=art.tiled('wood',2,1,0xefcea9)
  const signs=new Map()
  function sign(name,bg='#324b4a',ink='#fff3d6'){
    const key=name+bg+ink
    if(!signs.has(key))signs.set(key,art.label(name,bg,ink))
    return signs.get(key)
  }
  const blind=art.mat(0x9bacad,{roughness:.64,metalness:.12})
  const bays=Math.max(5,Math.round((w-1.4)/spec.bay))
  const bay=(w-1.1)/bays
  box(dark,0,2.62,6.12,w-.7,4.7,.16,0,false)
  box(stone,0,.43,6.86,w-.7,.22,1.6)
  box(stone,0,5.06,6.9,w-.5,.31,1.65)
  box(warm,0,4.77,6.6,w-1.4,.035,.09,0,false)

  for(let n=0;n<bays;n++){
    const x=-w/2+.55+(n+.5)*bay
    const entrance=Math.abs(x)<(bay*.63)
    // Deep window well: recessed real interior, transparent glass at the face, physical sill and jambs.
    box(glazing,x,2.65,7.72,bay-.34,4.1,.035,0,false)
    // Remove the opaque backing from the middle of the well.
    // The dark rear wall remains at z=6.12, and the visible interior is in front of it.
    // Rebuild a small perimeter frame rather than a full opaque panel.
    for(const side of [-1,1]){
      box(frame,x+side*(bay-.27)/2,2.65,7.79,.085,4.23,.15,0,false)
      box(frame,x+side*bay*.24,2.65,7.78,.065,4.12,.11,0,false)
    }
    for(const y of [.59,4.72])box(frame,x,y,7.78,bay-.19,.09,.15,0,false)
    box(frame,x,1.38,7.78,bay-.20,.055,.10,0,false)
    if(!entrance){
      // Kiosk or display counter in the glazed ground floor.
      box(oak,x,.92,6.64,bay*.82,1.1,.45,0,false)
      box(stone,x,1.53,6.7,bay*.86,.10,.62,0,false)
      const program=spec.programs[(n+spec.programs.length)%spec.programs.length]
      box(sign(program),x,3.13,6.27,bay*.66,.50,.04,0,false)
      if(p.id==='union'){
        // Exhibition plinths and brightly coloured programme posters.
        for(let k=0;k<3;k++){
          const shade=[0xc57c58,0x63898d,0xd9bc79][k]
          box(shade,x-bay*.24+k*bay*.24,2.24,6.37,.68,.96,.07,0,false)
          dbox(stone,x-bay*.24+k*bay*.24,2.44,6.43,.46,.045,.027,0,false)
        }
      }else if(p.id==='study'){
        box(frame,x,1.79,6.92,.62,.46,.07,0,false)
        box(panes[(n+1)%panes.length],x,1.80,6.97,.51,.35,.02,0,false)
        dbox(frame,x,1.52,6.76,.12,.18,.12,0,false)
      }else if(p.id==='life'){
        for(let k=0;k<4;k++){
          const xx=x-bay*.27+k*bay*.18
          box(k%2?accent:stone,xx,2.1,6.30,.56,.92,.19,0,false)
          dbox(frame,xx+.17,2.1,6.42,.045,.17,.035,0,false)
        }
      }else{
        for(let k=0;k<4;k++) dbox(blind,x,2.52-k*.16,6.32,bay*.57,.025,.025,0,false)
        box(frame,x,.91,6.70,bay*.68,.12,.48,0,false)
      }
    } else {
      box(warm,x,3.67,6.52,bay*.74,.04,.28,0,false)
      box(sign('欢迎进入','#334645','#f4edda'),x,2.98,6.27,bay*.73,.44,.035,0,false)
    }
  }
  // Thin facade piers divide the daylight wells. Ground shopfront is never a flat picture.
  for(let i=0;i<=bays;i++){
    const x=-w/2+.55+i*bay
    box(facade,x,2.68,7.52,.36,4.84,.58)
  }
  // Each upper room row is individually modelled with reflecting glass, reveals and shaded sills.
  for(let row=1;row<p.floors;row++){
    const y=3.55+row*3.6, ht=p.id==='office'?2.46:2.85
    for(let i=0;i<bays;i++){
      const x=-w/2+.55+(i+.5)*bay
      box(frame,x,y,7.23,bay-.31,ht+.22,.14,0,false)
      box(panes[(i*5+row*3)%panes.length],x,y,7.38,bay-.48,ht-.02,.055,0,false)
      box(frame,x,y,7.44,.077,ht,.13,0,false)
      box(stone,x,y-ht/2-.12,7.58,bay-.11,.16,.41)
      box(stone,x,y+ht/2+.12,7.63,bay-.11,.18,.48)
      // A few rendered blind ribs catch light only on the near decorative tier.
      if((row+i)%3!==0) for(let j=0;j<3;j++) dbox(blind,x,y+ht*.35-j*.13,7.45,bay*.70,.018,.027,0,false)
    }
    for(let i=0;i<=bays;i++)box(facade,-w/2+.55+i*bay,y,7.50,.36,ht+.43,.42)
    box(stone,0,y-ht/2-.34,7.68,w+.1,.23,.54)
  }
  box(facade,0,h-.36,7.55,w,.72,.52)
  // Back and side elevations reuse the same glass and physical trim rather than billboard photos.
  for(let row=0;row<p.floors;row++){
    const y=row===0?2.7:3.55+row*3.6,ht=row===0?3.55:2.55
    for(let n=0;n<bays;n++){
      const x=-w/2+.55+(n+.5)*bay
      box(frame,x,y,-7.49,bay-.28,ht+.12,.12,0,false)
      box(panes[(n+row)%panes.length],x,y,-7.57,bay-.46,ht-.10,.04,0,false)
      box(frame,x,y,-7.61,.075,ht,.06,0,false)
    }
    for(const side of [-1,1]){
      for(const z of [-5.25,-1.75,1.75,5.25]){
        box(frame,side*(w/2+.015),y,z,.10,ht+.15,3.08,0,false)
        box(panes[(Math.round(z+6)+row)%panes.length],side*(w/2+.09),y,z,.045,ht-.05,2.86,0,false)
        box(frame,side*(w/2+.14),y,z,.07,ht,.082,0,false)
        box(stone,side*(w/2+.18),y-ht/2-.09,z,.38,.14,3.27,0,false)
      }
    }
  }

  if(p.id==='union'){
    // Warm terracotta art centre, double-height centre surround and copper shade.
    for(const s of [-1,1]){
      box(accent,s*5.25,5.28,7.87,.60,h-1.35,.66)
      box(accent,s*(w/2-1.04),h*.52,7.92,1.4,h-.5,.55)
      for(let j=0;j<7;j++)dbox(stone,s*(w/2-.75-j*.19),7.15,8.24,.035,2.8,.15,0,false)
    }
    box(accent,0,h+.38,1.2,w*.62,.58,14.4)
    box(stone,0,5.14,8.25,12.4,.36,1.11)
    box(accent,0,4.55,8.89,12.4,.30,2.32)
  }else if(p.id==='study'){
    // The blue vertical circulation spine and white brise-soleil identify the teaching building.
    const spine=art.mat(0x456a98,{roughness:.2,metalness:.42,envMapIntensity:1.2})
    box(accent,0,(h+5)/2,7.70,5.4,h-5,.20)
    for(let row=1;row<p.floors;row++){
      const y=3.55+row*3.6
      box(spine,0,y,7.83,4.86,2.86,.05,0,false)
      box(frame,0,y,7.89,.09,2.86,.09,0,false)
      box(stone,0,y-1.53,8.05,5.45,.16,.42)
    }
    for(const s of [-1,1]){
      box(stone,s*3.01,(h+5)/2,8.03,.46,h-5,.67)
      for(let i=0;i<5;i++){
        const x=s*(6+i*3.13)
        box(stone,x,(h+4.7)/2,7.97,.19,h-4.7,.84)
      }
    }
    box(accent,0,h+.55,0,9.2,1.1,13.8)
    box(stone,0,h+1.2,0,10,.22,14.5)
    box(accent,0,4.53,8.8,13,.26,2.2)
  }else if(p.id==='life'){
    // Low, human-scale service arcade: staggered sage green canopies and two readable service storefronts.
    for(const s of [-1,1]){
      box(accent,s*8.1,4.48,8.49,8.3,.36,1.75)
      for(let j=0;j<4;j++)dbox(stone,s*8.1-3.2+j*2.10,4.52,9.02,.15,.37,1.04,0,false)
      const text=s<0?'闲置互换':'失物招领'
      box(art.label(text,'#31594e','#f3f0dc'),s*8.1,4.02,7.91,5.8,.55,.05,0,false)
    }
    box(accent,0,h+.25,-.9,w*.68,.4,13.8)
    box(stone,0,4.53,8.83,9.3,.22,2.34)
  }else if(p.id==='office'){
    // Symmetrical vertical stone pilasters, a civic cornice, and campus emblem.
    for(const x of [-w/2+1.2,-5.9,5.9,w/2-1.2]){
      box(stone,x,h/2,7.94,.64,h-.35,.67)
      box(stone,x,5.3,8.15,.87,.28,1.02)
      box(stone,x,h-.48,8.13,.90,.26,1.02)
    }
    box(accent,0,(h+5)/2,7.72,3.7,h-5,.09,0,false)
    const crest=art.paint(256,256,(c,w,h)=>{
      c.fillStyle='#4b666c';c.fillRect(0,0,w,h)
      c.strokeStyle='#ddca9d';c.lineWidth=8;c.beginPath();c.arc(128,128,100,0,Math.PI*2);c.stroke()
      c.fillStyle='#e4d5a9';c.font='600 86px "PingFang SC",sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText('梧',128,123)
    })
    box(art.mat(0xffffff,{map:crest,toneMapped:false},true),0,h-2.2,7.85,1.8,1.8,.035,0,false)
    box(stone,0,h+.17,0,w+.45,.32,16.0)
    box(stone,0,h+.48,0,w+.1,.26,15.6)
    box(stone,0,4.70,8.75,12,.3,2.3)
  }

  // Real perimeter door frames and a common, legible address band; click target stays unchanged.
  const doorW=2.5
  for(const s of [-1,1]){
    const x=s*(doorW/2+.1)
    for(const xx of [x-doorW/2,x+doorW/2])box(frame,xx,2.25,8.06,.10,3.52,.15,0,false)
    for(const yy of [.49,4.01])box(frame,x,yy,8.06,doorW,.105,.15,0,false)
    box(glazing,x,2.25,8.02,doorW-.17,3.35,.035,0,false)
    box(frame,x-s*.83,2.08,8.16,.05,.75,.11,0,false)
  }
  const nameW=Math.min(11.1,w*.47)
  const signY=p.id==='office'?5.27:5.02
  box(accent,0,signY,9.52,nameW,.67,.26)
  box(sign(spec.frontage,'#344b4b','#fff2d9'),0,signY,9.67,Math.min(nameW-.7,6.7),.61,.035,0,false)
  box(sign(spec.subtitle,'#eee5d3','#314746'),0,3.83,8.2,4.6,.43,.035,0,false)
}
