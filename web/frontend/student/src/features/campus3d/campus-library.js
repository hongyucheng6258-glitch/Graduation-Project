// Original procedural library frontage. Layered actual geometry rather than a repeated photograph.
export function buildLibraryFront(art, box, p, facade, wood, detailBox) {
  const w=p.width, h=p.floors*3.6+1.9
  const frame=art.mat(0x343e40,{roughness:.38,metalness:.72})
  const inner=art.mat(0x4f4b40,{roughness:.86})
  const books=[0x9e5840,0x466e70,0xd8c497,0x687755,0xb0865a,0x777d84]
  const glazing=art.mat(0x98b3c6,{roughness:.18,metalness:.3,transparent:true,opacity:.41,depthWrite:false,envMapIntensity:1.35})
  const light=art.mat(0xe7c891,{emissive:0xe9b774,emissiveIntensity:.47,roughness:.52})
  box(inner,0,h/2,6.05,w-.6,h-.25,.2)
  for(let row=0;row<p.floors;row++){
    const y=row===0?2.7:3.55+row*3.6
    const height=row===0?4.7:3.55
    const bot=y-height/2, top=y+height/2
    // floor slab, ceiling and warm linear fixtures, visible beyond the glass
    box(facade,0,bot+.09,6.8,w-.55,.21,1.44)
    box(facade,0,top-.06,6.8,w-.55,.19,1.44)
    box(light,0,top-.24,6.64,w-1.1,.035,.09,0,false)
    const bays=14,bay=(w-1.1)/bays
    for(let i=0;i<=bays;i++){
      const x=-w/2+.55+i*bay
      box(frame,x,y,7.65,.12,height,.19,0,false)
      if(i===bays)continue
      const cx=x+bay/2
      box(glazing,cx,y,7.60,bay-.13,height-.18,.04,0,false)
      box(frame,cx,bot+.52,7.65,bay,.055,.08,0,false)
      if(row===0&&Math.abs(cx)<3.4) continue
      if((i+row*3)%5===0){
        box(wood,cx,bot+.77,6.78,bay-.56,.10,.52,0,false)
        box(inner,cx,bot+.42,6.77,.08,.71,.46,0,false)
        box(light,cx+.38,bot+1.24,6.95,.12,.25,.13,0,false)
        continue
      }
      box(wood,cx,y-.1,6.48,bay-.44,height*.69,.17,0,false)
      for(let j=0;j<4;j++){
        const sy=bot+.62+j*(height-.9)/4
        box(wood,cx,sy,6.68,bay-.49,.065,.41,0,false)
        for(let k=0;k<11;k++){
          const bh=.2+((k*13+i*7+row*5+j*9)%19)*.012
          const bx=cx-bay*.36+k*(bay*.72/11)
          detailBox(books[(k*3+i*7+j+row)%books.length],bx,sy+.025+bh/2,6.91,.11+(k%3)*.018,bh,.11,0,false)
        }
      }
    }
    box(frame,0,bot+.1,7.69,w-.7,.10,.16,0,false)
    box(frame,0,top-.09,7.69,w-.7,.10,.16,0,false)
  }
  // Warm central lobby is visible through the glazing, including a lit information desk and sign.
  box(art.mat(0x8d8674,{roughness:.82}),0,2.1,6.19,6.3,3.9,.09,0,false)
  box(wood,0,.75,6.41,3.65,1.12,.44,0,false)
  box(facade,0,1.36,6.47,3.75,.1,.55,0,false)
  box(light,0,3.8,6.57,5.45,.058,.4,0,false)
  box(art.label('图书馆 · 服务大厅','#34484b','#fcf0cf'),0,2.97,6.28,4.4,.51,.035,0,false)
  // Recessed main entrance: doors, pull bars, stone sill and deeper projecting canopy.
  for(const side of [-1,1]){
    const x=side*1.53
    // Perimeter only: a solid panel would mask the translucent glass and lobby.
    for(const y of [.22,4.0])box(frame,x,y,7.84,2.91,.12,.13)
    for(const d of [-1.40,1.40])box(frame,x+d,2.11,7.84,.10,3.78,.13)
    box(glazing,x,2.13,7.91,2.69,3.57,.04,0,false)
    box(frame,x+side*1.28,2.13,7.98,.09,3.6,.11)
    box(frame,x-side*.53,2.12,8.03,.06,.88,.15)
  }
  box(facade,0,4.37,8.54,12.2,.26,2.18)
  box(light,0,4.21,8.72,10,.03,.09,0,false)
}
