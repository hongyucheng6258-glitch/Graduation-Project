import * as T from 'three'
import { SUN_POSITION } from './campus-rendering.js'

// Bounded procedural surface: Fresnel reflection, multi-frequency wave normals and shallow water.
// This is a sky/reflection approximation, not a screen-space mirror or ray tracing pass.
export function createLakeWater(art){
  return art.keep(new T.ShaderMaterial({
    uniforms:{
      time:{value:0},
      sun:{value:SUN_POSITION.clone().normalize()},
      quality:{value:1},
    },
    vertexShader:`
      varying vec3 vWorld; varying vec2 vLocal;
      void main(){
        vec4 wp=modelMatrix*vec4(position,1.);
        vWorld=wp.xyz;
        vLocal=position.xy;
        gl_Position=projectionMatrix*viewMatrix*wp;
      }
    `,
    fragmentShader:`
      uniform float time;
      uniform vec3 sun;
      uniform float quality;
      varying vec3 vWorld;
      varying vec2 vLocal;
      void main(){
        vec2 p=vWorld.xz;
        float a=dot(p,vec2(2.8,1.1))+.67*sin(dot(p,vec2(.28,.41))+time*.24)+time*.78;
        float b=dot(p,vec2(-1.8,3.6))+.53*sin(dot(p,vec2(.41,-.33))-time*.19)+time*.91;
        float c=dot(p,vec2(6.2,-2.3))+time*1.26;
        float d=dot(p,vec2(-5.6,-7.1))-time*.64;
        vec2 slope=.012*cos(a)*vec2(2.8,1.1)+.0065*cos(b)*vec2(-1.8,3.6);
        slope+=quality*(.0015*cos(c)*vec2(6.2,-2.3)+.0009*cos(d)*vec2(-5.6,-7.1));
        vec3 N=normalize(vec3(-slope.x,1.,-slope.y));
        vec3 V=normalize(cameraPosition-vWorld);
        vec3 R=reflect(-V,N);
        float y=max(0.,R.y);
        float fres=0.025+.975*pow(1.-max(0.,dot(N,V)),5.);
        vec3 sky=mix(vec3(.24,.36,.48),vec3(.065,.20,.37),smoothstep(0.,.84,y));
        // Trees along the shore tint grazing reflections; no extra reflection render target.
        sky=mix(vec3(.115,.22,.19),sky,smoothstep(-.08,.42,R.y));
        float radius=length(vLocal)/16.6;
        float shallow=smoothstep(.79,.98,radius);
        float bottom=.045*cos(a+b)+.025*sin(c-b);
        vec3 deep=mix(vec3(.018,.106,.125),vec3(.105,.22,.15),shallow);
        deep+=vec3(.12,.16,.10)*bottom*(.3+.7*shallow);
        float shine=pow(max(0.,dot(R,sun)),mix(46.,87.,quality));
        float sparkle=quality*pow(max(0.,dot(R,sun)),180.);
        float ripple=.01*sin(a)*cos(b);
        vec3 col=mix(deep,sky,min(.70,fres*.68+.085))+vec3(1.0,.77,.49)*(shine*.27+sparkle*.27);
        col+=vec3(ripple,ripple,ripple*.7);
        col=mix(col,vec3(.28,.34,.20),smoothstep(.988,.998,radius)*.35);
        float fog=1.-exp(-.000025*dot(cameraPosition-vWorld,cameraPosition-vWorld));
        col=mix(col,vec3(.53,.63,.66),fog);
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  }))
}

// Original, metrically aligned sports-field map. The campus space is a compact training pitch,
// not a regulation-sized competition stadium; lanes and field markings have consistent scale.
export function createTrackTexture(art){
  return art.paint(1536,1728,(c,actualW,actualH)=>{
    const w=1024,h=1152
    c.scale(actualW/w,actualH/h)
    let seed=497
    const rnd=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
    const stadium=(inset)=>{
      c.beginPath()
      c.roundRect(19+inset,19+inset,w-38-2*inset,h-38-2*inset,(w-38-2*inset)/2)
    }
    c.fillStyle='#729272';c.fillRect(0,0,w,h)
    stadium(0);c.fillStyle='#a74e42';c.fill()
    const count=6,lane=25
    for(let i=0;i<count;i++){
      stadium(i*lane);c.fillStyle=i%2?'#a74d43':'#b25648';c.fill()
    }
    stadium(count*lane);c.fillStyle='#5d824e';c.fill()
    c.save();stadium(count*lane);c.clip()
    for(let j=0;j<11;j++){
      c.fillStyle=j%2?'#547b45':'#61854d'
      c.fillRect(0,j*h/11,w,h/11)
    }
    for(let i=0;i<28000;i++){
      c.fillStyle=i%2?'#d4dc9b20':'#1e482a22'
      c.fillRect(rnd()*w,rnd()*h,.7+rnd()*2.3,1+rnd()*3.1)
    }
    c.restore()
    // Fine rubber aggregate is restricted to the running lanes.
    c.save();stadium(0);c.clip()
    for(let i=0;i<26000;i++){
      const x=rnd()*w,y=rnd()*h,dx=Math.abs(x-w/2),dy=Math.max(0,Math.abs(y-h/2)-(h-w)/2)
      const r=Math.hypot(dx,dy)
      if(r>(w-38)/2-count*lane&&r<(w-38)/2){c.fillStyle=i%3?'#f2b8901c':'#391f201b';c.fillRect(x,y,1+rnd()*1.8,1+rnd()*1.8)}
    }
    c.restore()
    c.strokeStyle='#f5eee1';c.lineWidth=3.1
    for(let i=0;i<=count;i++){stadium(i*lane);c.stroke()}
    // Start/finish line and lane numbers on the near straight.
    c.strokeStyle='#f5eee1';c.lineWidth=4
    c.beginPath();c.moveTo(20,h/2+38);c.lineTo(20+count*lane,h/2+38);c.stroke()
    c.fillStyle='#f3e8d6';c.font='600 19px sans-serif'
    for(let i=0;i<count;i++)c.fillText(String(6-i),25+i*lane,h/2+27)
    const x=280,y=235,pw=w-2*x,ph=h-2*y
    c.strokeStyle='#f1efdf';c.lineWidth=3
    c.strokeRect(x,y,pw,ph)
    c.beginPath();c.moveTo(x,h/2);c.lineTo(w-x,h/2);c.stroke()
    c.beginPath();c.arc(w/2,h/2,75,0,Math.PI*2);c.stroke()
    c.fillStyle='#f1efdf';c.beginPath();c.arc(w/2,h/2,4,0,Math.PI*2);c.fill()
    for(const end of [-1,1]){
      const gy=end<0?y:h-y
      const sign=end<0?1:-1
      c.strokeRect(w/2-146,Math.min(gy,gy+sign*95),292,95)
      c.strokeRect(w/2-66,Math.min(gy,gy+sign*37),132,37)
      c.beginPath();c.arc(w/2,gy+sign*75,3.5,0,Math.PI*2);c.fill()
    }
  })
}

// Leaf blades are real meshes, not image planes. All near reeds share a tiny geometry and material.
export function reedGeometry(){
  const g=new T.BufferGeometry()
  const v=[]
  const edges=t=>{
    const width=.018*(1-t)**.7
    return [[.05*t*t-width,.85*t,.16*t*t],[.05*t*t+width,.85*t,.16*t*t]]
  }
  for(let i=0;i<4;i++){
    const [l,r]=edges(i/4),[ll,rr]=edges((i+1)/4)
    v.push(...l,...r,...ll,...r,...rr,...ll)
  }
  g.setAttribute('position',new T.Float32BufferAttribute(v,3))
  g.computeVertexNormals()
  return g
}
